// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

package main

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"embed"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"html/template"
	"io"
	"io/fs"
	"log"
	"net/http"
	"net/http/httputil"
	"net/url"
	"strconv"
	"strings"
	"time"
)

const cookieName = "__session"

// The page a person was on, or asked for, when they had to sign in. They return to it afterwards.
// It holds an address of this site and nothing else; the session guard script writes it too, so it
// is readable by scripts and is checked again when used.
const returnCookie = "__door_return"

// How long a remembered page waits for the sign-in to finish.
const returnTTL = 15 * time.Minute

// What the door answers with when it, not the application, refuses a request for lack of a
// session. The session guard script in the page reads it and takes the person to the sign-in page.
const sessionHeader = "X-Door-Session"

// Where the new interfaces send the browser after their sign-out, so the door session ends too.
const signedOutPage = loginPath + "?e=signed-out"

// The sign-in page. The application has no page at this address: its own sign-in pages are
// /desktop/login and /mobile/login, and the old interface signs in at #login.
const loginPath = "/login"

// The sign-out request of the new interfaces is about 150 bytes. A larger body is not it.
const signOutBodyLimit = 4096

//go:embed web
var web embed.FS

// Paths of the application that take a password. The door is the only way in, so these stay closed:
// people sign in with Google and the application trusts the door for who they are.
var closedPaths = map[string]bool{
	"/api/v1/signin":                           true,
	"/api/v1/users/password_reset":             true,
	"/api/v1/users/password_reset_verify":      true,
	"/api/v1/users/password_change":            true,
	"/api/v1/users/admin_password_auth":        true,
	"/api/v1/users/admin_password_auth_verify": true,
}

type door struct {
	cfg       config
	upstream  *url.URL
	authHost  *url.URL
	verifier  *tokenVerifier
	tokens    tokenSource
	login     *template.Template
	errPage   *template.Template
	version   string
	now       func() time.Time
	analytics analytics
}

func newDoor(cfg config) (*door, error) {
	u, err := url.Parse(cfg.upstream)
	if err != nil || u.Scheme == "" || u.Host == "" {
		return nil, fmt.Errorf("DOOR_UPSTREAM is not a URL: %q", cfg.upstream)
	}
	tpl, err := template.ParseFS(web, "web/login.html")
	if err != nil {
		return nil, err
	}
	errTpl, err := template.ParseFS(web, "web/error.html")
	if err != nil {
		return nil, err
	}
	an, err := newAnalytics(cfg.umamiSrc, cfg.umamiWebsiteID)
	if err != nil {
		return nil, err
	}
	return &door{
		analytics: an,
		cfg:       cfg,
		upstream:  u,
		authHost:  &url.URL{Scheme: "https", Host: cfg.firebaseDomain},
		verifier:  newTokenVerifier(cfg.firebaseProj),
		tokens:    newMetadataTokens(cfg.upstream),
		login:     tpl,
		errPage:   errTpl,
		version:   staticVersion(),
		now:       time.Now,
	}, nil
}

// staticVersion names the page's own files by their content. The sign-in page adds it to their
// addresses, so a cache between the door and the browser never pairs a new page with old styles.
func staticVersion() string {
	h := sha256.New()
	fs.WalkDir(web, "web/static", func(path string, e fs.DirEntry, err error) error {
		if err != nil || e.IsDir() {
			return err
		}
		b, err := web.ReadFile(path)
		if err != nil {
			return err
		}
		h.Write([]byte(path))
		h.Write(b)
		return nil
	})
	return fmt.Sprintf("%x", h.Sum(nil))[:12]
}

func (d *door) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /__door/healthz", func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte("ok")) })
	mux.HandleFunc("GET "+loginPath, d.serveLogin)
	mux.HandleFunc("GET /__door/login", oldLoginAddress)
	static, _ := fs.Sub(web, "web")
	mux.Handle("GET /__door/static/", http.StripPrefix("/__door/", http.FileServerFS(static)))
	for path, file := range siteIcons {
		mux.HandleFunc("GET "+path, serveIcon(file))
	}
	mux.HandleFunc("GET /mobile/manifest.webmanifest", serveManifest)
	mux.HandleFunc("POST /__door/session", d.createSession)
	mux.HandleFunc("GET /__door/logout", d.logout)
	if d.cfg.authOwnDomain {
		mux.Handle("/__/auth/", d.authPages())
		mux.Handle("GET /__/firebase/init.json", d.authPages())
	}
	mux.Handle("/", d.guard(markGraphQLSignOut(d.proxy())))
	return securityHeaders(mux)
}

// siteIcons are the browser and home-screen icons of the whole site. The door answers these paths
// itself, signed in or not, so the sign-in page and every page of the application show the same icon.
var siteIcons = map[string]string{
	"/favicon.ico":                      "favicon.ico",
	"/favicon.svg":                      "favicon.svg",
	"/icon-192.png":                     "icon-192.png",
	"/apple-touch-icon.png":             "apple-touch-icon.png",
	"/assets/frontend/app-icon-192.png": "icon-192.png",
	"/assets/frontend/app-icon-512.png": "icon-512.png",
}

func serveIcon(file string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "public, max-age=3600")
		http.ServeFileFS(w, r, web, "web/static/icons/"+file)
	}
}

// serveManifest answers the mobile app's install manifest with Fluxy's name and colors; the
// Zammad one names the app "Zammad".
func serveManifest(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/manifest+json")
	w.Header().Set("Cache-Control", "public, max-age=3600")
	b, _ := web.ReadFile("web/manifest.webmanifest")
	w.Write(b)
}

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Strict-Transport-Security", "max-age=31536000")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "same-origin")
		next.ServeHTTP(w, r)
	})
}

func (d *door) serveLogin(w http.ResponseWriter, r *http.Request) {
	if _, ok := d.session(r); ok && r.URL.Query().Get("e") == "" {
		http.Redirect(w, r, "/auth/sso", http.StatusSeeOther)
		return
	}
	h := w.Header()
	h.Set("Content-Security-Policy", d.analytics.allowIn(strings.Join([]string{
		"default-src 'self'",
		"script-src 'self' https://www.gstatic.com https://apis.google.com",
		"connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com",
		"frame-src " + d.authFrames() + " https://accounts.google.com",
		"img-src 'self' data:",
		"style-src 'self'",
		"frame-ancestors 'none'",
	}, "; ")))
	h.Set("Cache-Control", "no-store")
	err := d.login.Execute(w, map[string]any{
		"Analytics":  template.HTML(d.analytics.tags(d.version)),
		"APIKey":     d.cfg.firebaseAPIKey,
		"AuthDomain": d.authDomain(r),
		"ProjectID":  d.cfg.firebaseProj,
		"V":          d.version,
	})
	if err != nil {
		log.Printf("login page: %v", err)
	}
}

// authDomain is where the sign-in window opens: the identity provider's own address or, with
// authOwnDomain, the address the visitor is on.
func (d *door) authDomain(r *http.Request) string {
	if d.cfg.authOwnDomain {
		return r.Host
	}
	return d.cfg.firebaseDomain
}

func (d *door) authFrames() string {
	if d.cfg.authOwnDomain {
		return "'self'"
	}
	return "https://" + d.cfg.firebaseDomain
}

// authPages serves the identity provider's sign-in helper pages under this site's own address,
// so the sign-in window shows the address the visitor came to. They are open: nobody is signed
// in yet. Nothing of the door or of the visitor's session goes along.
func (d *door) authPages() http.Handler {
	return &httputil.ReverseProxy{
		Rewrite: func(pr *httputil.ProxyRequest) {
			pr.SetURL(d.authHost)
			pr.Out.Host = d.authHost.Host
			h := pr.Out.Header
			for _, k := range []string{"Cookie", "Authorization", "X-Forwarded-User", "Remote-User", "X-Serverless-Authorization"} {
				h.Del(k)
			}
		},
	}
}

// createSession takes a fresh Firebase ID token from the sign-in page and, for an allowed person,
// sets the door's own session cookie. The ID token itself is not kept.
func (d *door) createSession(w http.ResponseWriter, r *http.Request) {
	if r.Header.Get("X-Door") != "1" {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	var body struct {
		IDToken string `json:"idToken"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10)).Decode(&body); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	claims, err := d.verifier.verify(r.Context(), body.IDToken, d.now())
	if err != nil {
		log.Printf("sign-in refused: %v", err)
		http.Error(w, "sign-in failed", http.StatusUnauthorized)
		return
	}
	if !d.allowed(claims.Email) {
		log.Printf("sign-in refused: %s is not allowed", claims.Email)
		http.Error(w, "this account has no access", http.StatusForbidden)
		return
	}
	http.SetCookie(w, &http.Cookie{
		Name:     cookieName,
		Value:    d.sign(claims.Email, d.now().Add(d.cfg.sessionTTL)),
		Path:     "/",
		MaxAge:   int(d.cfg.sessionTTL.Seconds()),
		Secure:   true,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
	log.Printf("signed in: %s", claims.Email)
	w.WriteHeader(http.StatusNoContent)
}

func (d *door) logout(w http.ResponseWriter, r *http.Request) {
	clearSession(w)
	http.Redirect(w, r, signedOutPage, http.StatusSeeOther)
}

func clearSession(w http.ResponseWriter) {
	http.SetCookie(w, clearedCookie())
}

func clearedCookie() *http.Cookie {
	return &http.Cookie{Name: cookieName, Value: "", Path: "/", MaxAge: -1, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode}
}

type graphQLSignOutKey struct{}

func isGraphQLSignOut(ctx context.Context) bool {
	v, _ := ctx.Value(graphQLSignOutKey{}).(bool)
	return v
}

// markGraphQLSignOut recognises the sign-out of the new desktop and mobile interfaces. They sign out
// with the GraphQL mutation "logout", sent on its own, and never call /api/v1/signout.
func markGraphQLSignOut(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/graphql" || r.ContentLength <= 0 || r.ContentLength > signOutBodyLimit {
			next.ServeHTTP(w, r)
			return
		}
		body, err := io.ReadAll(io.LimitReader(r.Body, signOutBodyLimit))
		r.Body.Close()
		r.Body = io.NopCloser(bytes.NewReader(body))
		var op struct {
			OperationName string `json:"operationName"`
		}
		if err != nil || json.Unmarshal(body, &op) != nil || op.OperationName != "logout" {
			next.ServeHTTP(w, r)
			return
		}
		// The answer is rewritten below, so it has to arrive uncompressed.
		r.Header.Set("Accept-Encoding", "identity")
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), graphQLSignOutKey{}, true)))
	})
}

// endDoorSessionOnSignOut ends the door session with the application session. The interface follows
// externalLogoutUrl when the answer carries one; without it the person would stay on a sign-in page
// of the application that the door keeps closed, still signed in at the door.
func endDoorSessionOnSignOut(resp *http.Response) error {
	body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	resp.Body.Close()
	if err != nil {
		return err
	}
	var answer struct {
		Data struct {
			Logout map[string]any `json:"logout"`
		} `json:"data"`
	}
	if json.Unmarshal(body, &answer) == nil && answer.Data.Logout["success"] == true {
		resp.Header.Add("Set-Cookie", clearedCookie().String())
		if u, _ := answer.Data.Logout["externalLogoutUrl"].(string); u == "" {
			answer.Data.Logout["externalLogoutUrl"] = signedOutPage
			if rewritten, err := json.Marshal(map[string]any{"data": map[string]any{"logout": answer.Data.Logout}}); err == nil {
				body = rewritten
			}
		}
	}
	resp.Body = io.NopCloser(bytes.NewReader(body))
	resp.ContentLength = int64(len(body))
	resp.Header.Set("Content-Length", strconv.Itoa(len(body)))
	return nil
}

// loginWith sends a page request back to the sign-in page with a reason it explains.
func loginWith(w http.ResponseWriter, r *http.Request, reason string) {
	http.Redirect(w, r, loginPath+"?e="+reason, http.StatusSeeOther)
}

func isPage(r *http.Request) bool {
	return r.Method == http.MethodGet && !strings.HasPrefix(r.URL.Path, "/api/") && strings.Contains(r.Header.Get("Accept"), "text/html")
}

func (d *door) allowed(email string) bool {
	email = strings.ToLower(email)
	for _, e := range d.cfg.allowedEmails {
		if email == e {
			return true
		}
	}
	at := strings.LastIndexByte(email, '@')
	if at < 0 {
		return false
	}
	for _, dom := range d.cfg.allowedDomains {
		if email[at+1:] == dom {
			return true
		}
	}
	return false
}

// guard lets a request through only with a valid door session of an allowed person.
func (d *door) guard(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		email, ok := d.session(r)
		if !ok {
			if isPage(r) {
				rememberPage(w, r)
				_, err := r.Cookie(cookieName)
				if err == nil {
					clearSession(w)
					loginWith(w, r, "session-ended")
					return
				}
				http.Redirect(w, r, loginPath, http.StatusSeeOther)
				return
			}
			w.Header().Set(sessionHeader, "none")
			http.Error(w, "sign in first", http.StatusUnauthorized)
			return
		}
		if closedPaths[strings.TrimSuffix(r.URL.Path, "/")] {
			http.Error(w, "password sign-in is closed; sign in with Google", http.StatusForbidden)
			return
		}
		if isOpeningSite(r) {
			http.Redirect(w, r, startPage(r), http.StatusSeeOther)
			return
		}
		if isPage(r) && isAppSignIn(r.URL.Path) {
			// The application's own sign-in pages take a password, which is closed. With a door
			// session the person is signed in to the application again instead.
			http.Redirect(w, r, "/auth/sso", http.StatusSeeOther)
			return
		}
		if to, ok := englishAddress(r); ok {
			http.Redirect(w, r, to, http.StatusMovedPermanently)
			return
		}
		if to, ok := phonePage(r); ok {
			http.Redirect(w, r, to, http.StatusSeeOther)
			return
		}
		next.ServeHTTP(w, r.WithContext(withEmail(r.Context(), email)))
	})
}

func (d *door) session(r *http.Request) (string, bool) {
	c, err := r.Cookie(cookieName)
	if err != nil {
		return "", false
	}
	email, err := d.verifySigned(c.Value, d.now())
	if err != nil || !d.allowed(email) {
		return "", false
	}
	return email, true
}

// The cookie is "base64(email|unix-expiry).base64(hmac)". The door alone issues and reads it.
func (d *door) sign(email string, exp time.Time) string {
	payload := base64.RawURLEncoding.EncodeToString([]byte(strings.ToLower(email) + "|" + strconv.FormatInt(exp.Unix(), 10)))
	return payload + "." + base64.RawURLEncoding.EncodeToString(d.mac(payload))
}

func (d *door) verifySigned(v string, now time.Time) (string, error) {
	payload, sig, ok := strings.Cut(v, ".")
	if !ok {
		return "", errors.New("malformed")
	}
	got, err := base64.RawURLEncoding.DecodeString(sig)
	if err != nil || !hmac.Equal(got, d.mac(payload)) {
		return "", errors.New("bad signature")
	}
	raw, err := base64.RawURLEncoding.DecodeString(payload)
	if err != nil {
		return "", errors.New("malformed")
	}
	email, expS, ok := strings.Cut(string(raw), "|")
	exp, err := strconv.ParseInt(expS, 10, 64)
	if !ok || err != nil || now.Unix() >= exp {
		return "", errors.New("expired")
	}
	return email, nil
}

func (d *door) mac(payload string) []byte {
	m := hmac.New(sha256.New, d.cfg.cookieKey)
	m.Write([]byte(payload))
	return m.Sum(nil)
}

// proxy forwards to the private application. Headers a visitor could use to claim an identity are
// dropped; the door sets the person it verified and its own token for the application's IAM check.
func (d *door) proxy() http.Handler {
	return &httputil.ReverseProxy{
		Rewrite: func(pr *httputil.ProxyRequest) {
			pr.SetURL(d.upstream)
			pr.Out.Host = d.upstream.Host
			h := pr.Out.Header
			for _, k := range []string{"X-Forwarded-User", "Remote-User", "Authorization", "X-Serverless-Authorization"} {
				h.Del(k)
			}
			h.Set("X-Forwarded-User", emailFrom(pr.In.Context()))
			h.Set("X-Forwarded-Proto", "https")
			h.Set("X-Forwarded-Host", pr.In.Host)
			stripCookie(pr.Out, cookieName)
			if isPage(pr.In) {
				// Pages come back uncompressed to the door, which adds its tags to them.
				h.Del("Accept-Encoding")
			}
			tok, err := d.tokens.token(pr.In.Context())
			if err != nil {
				log.Printf("upstream token: %v", err)
			}
			// Not Authorization: the application reads that header as a sign-in of its own and
			// answers 401 to a person who has no application session yet.
			h.Set("X-Serverless-Authorization", "Bearer "+tok)
		},
		ModifyResponse: func(resp *http.Response) error {
			req := resp.Request
			switch {
			case req.URL.Path == "/auth/sso" && (resp.StatusCode == http.StatusUnauthorized || resp.StatusCode == http.StatusForbidden):
				// Allowed by the door, but the application has no user for this account.
				log.Printf("no application account: %s", emailFrom(req.Context()))
				redirectResponse(resp, loginPath+"?e=no-account", true)
			case req.URL.Path == "/auth/sso" && isRedirect(resp.StatusCode) && isAppRoot(resp.Header.Get("Location")):
				// Back to the page the person was on or asked for. Without one, clients work in the
				// new interface; the old one stays reachable from inside the site.
				if to, ok := rememberedPage(req); ok {
					resp.Header.Set("Location", to)
				} else {
					resp.Header.Set("Location", startPage(req))
				}
				if _, err := req.Cookie(returnCookie); err == nil {
					resp.Header.Add("Set-Cookie", (&http.Cookie{Name: returnCookie, Value: "", Path: "/", MaxAge: -1, Secure: true, SameSite: http.SameSiteLaxMode}).String())
				}
			case req.URL.Path == "/auth/sso" && resp.StatusCode >= 500:
				redirectResponse(resp, loginPath+"?e=app-unavailable", false)
			case req.URL.Path == "/api/v1/signout" && req.Method == http.MethodDelete:
				// Signing out of the application signs out of the door too.
				resp.Header.Add("Set-Cookie", clearedCookie().String())
			case isGraphQLSignOut(req.Context()) && resp.StatusCode == http.StatusOK:
				return endDoorSessionOnSignOut(resp)
			case isPage(req) && resp.StatusCode >= 400 && strings.HasPrefix(resp.Header.Get("Content-Type"), "text/html"):
				if err := d.replaceErrorPage(resp); err != nil {
					return err
				}
			}
			return d.addPageTags(resp)
		},
		ErrorHandler: func(w http.ResponseWriter, r *http.Request, err error) {
			log.Printf("application unreachable: %s %s: %v", r.Method, r.URL.Path, err)
			if isPage(r) || r.URL.Path == "/auth/sso" {
				loginWith(w, r, "app-unavailable")
				return
			}
			http.Error(w, "the application is not reachable; try again in a minute", http.StatusBadGateway)
		},
		FlushInterval: -1,
		ErrorLog:      log.Default(),
	}
}

func redirectResponse(resp *http.Response, location string, endSession bool) {
	resp.Body.Close()
	resp.StatusCode = http.StatusSeeOther
	resp.Status = "303 See Other"
	resp.Header = http.Header{"Location": {location}, "Cache-Control": {"no-store"}}
	if endSession {
		resp.Header.Add("Set-Cookie", (&http.Cookie{Name: cookieName, Value: "", Path: "/", MaxAge: -1, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode}).String())
	}
	resp.Body = http.NoBody
	resp.ContentLength = 0
}

func stripCookie(r *http.Request, name string) {
	var kept []string
	for _, c := range r.Cookies() {
		if c.Name != name {
			kept = append(kept, c.Name+"="+c.Value)
		}
	}
	r.Header.Del("Cookie")
	if len(kept) > 0 {
		r.Header.Set("Cookie", strings.Join(kept, "; "))
	}
}

func isRedirect(code int) bool {
	return code == http.StatusFound || code == http.StatusSeeOther || code == http.StatusMovedPermanently || code == http.StatusTemporaryRedirect
}

// rememberPage keeps the address of a page that was asked for without a session.
func rememberPage(w http.ResponseWriter, r *http.Request) {
	to := r.URL.RequestURI()
	if _, ok := returnPage(to); !ok {
		return
	}
	http.SetCookie(w, &http.Cookie{
		Name:     returnCookie,
		Value:    url.QueryEscape(to),
		Path:     "/",
		MaxAge:   int(returnTTL.Seconds()),
		Secure:   true,
		SameSite: http.SameSiteLaxMode,
	})
}

// rememberedPage is the page to return to after sign-in, if one was kept and is still acceptable.
func rememberedPage(r *http.Request) (string, bool) {
	c, err := r.Cookie(returnCookie)
	if err != nil {
		return "", false
	}
	to, err := url.QueryUnescape(c.Value)
	if err != nil {
		return "", false
	}
	return returnPage(to)
}

// returnPage accepts an address to return to: a page of this site, never another site, and never
// a page that signs in or out or one the start page already stands for.
func returnPage(to string) (string, bool) {
	if len(to) > 2048 || !strings.HasPrefix(to, "/") || strings.HasPrefix(to, "//") || strings.ContainsAny(to, "\\\r\n\t") {
		return "", false
	}
	u, err := url.Parse(to)
	if err != nil || u.Scheme != "" || u.Host != "" || u.User != nil {
		return "", false
	}
	path := strings.TrimSuffix(u.Path, "/")
	switch {
	case path == "" && u.Fragment == "" && u.RawQuery == "",
		path == "/desktop", path == "/mobile",
		path == loginPath, isAppSignIn(path),
		strings.HasSuffix(path, "/logout"),
		path == "" && (strings.HasPrefix(u.Fragment, "login") || strings.HasPrefix(u.Fragment, "logout")),
		strings.HasPrefix(path, "/auth/"), strings.HasPrefix(path, "/__"),
		strings.HasPrefix(path, "/api/"), path == "/graphql":
		return "", false
	}
	return to, true
}

// isAppRoot reports whether a redirect target is the application start page, relative or absolute.
func isAppRoot(location string) bool {
	u, err := url.Parse(location)
	if err != nil {
		return false
	}
	return (u.Path == "" || u.Path == "/") && u.RawQuery == ""
}

// startPage is the new interface that fits the device: the mobile one on phones, the desktop one
// elsewhere. Without it a phone loads the desktop page and is then sent on to the mobile one.
func startPage(r *http.Request) string {
	if isPhone(r) {
		return "/mobile/"
	}
	return "/desktop/"
}

// isOpeningSite reports a person opening the bare address, typed or from a bookmark. The old
// interface at / stays reachable by a link from inside the site (its Referer is this site) or with
// any query, such as /?admin, because the old interface still holds the administration pages.
func isOpeningSite(r *http.Request) bool {
	if !isPage(r) || r.URL.Path != "/" || r.URL.RawQuery != "" {
		return false
	}
	ref, err := url.Parse(r.Referer())
	return r.Referer() == "" || err != nil || ref.Host != r.Host
}

// errorTexts are the words of the door's own error pages, by status class.
var errorTexts = map[int][2]string{
	http.StatusNotFound:            {"Page not found", "This address does not lead to a page of Fluxy Support. Check the address, or go to your cases."},
	http.StatusForbidden:           {"No access to this page", "Your account cannot open this page. If you think it should, write to info@fluxy.one."},
	http.StatusBadRequest:          {"This request could not be processed", "Go back and try again. If it keeps happening, write to info@fluxy.one."},
	http.StatusInternalServerError: {"Fluxy Support did not open", "Try again in a minute. If it keeps happening, write to info@fluxy.one."},
}

// replaceErrorPage swaps the application's own error page, which is Zammad's, for a Fluxy one
// with the same status code.
func (d *door) replaceErrorPage(resp *http.Response) error {
	key := resp.StatusCode
	switch {
	case key >= 500:
		key = http.StatusInternalServerError
	case key != http.StatusNotFound && key != http.StatusForbidden:
		key = http.StatusBadRequest
	}
	texts := errorTexts[key]
	var buf bytes.Buffer
	if err := d.errPage.Execute(&buf, map[string]any{"Code": resp.StatusCode, "Title": texts[0], "Text": texts[1], "V": d.version}); err != nil {
		return err
	}
	resp.Body.Close()
	resp.Body = io.NopCloser(&buf)
	resp.ContentLength = int64(buf.Len())
	resp.Header.Set("Content-Length", strconv.Itoa(buf.Len()))
	resp.Header.Del("Content-Encoding")
	resp.Header.Set("Content-Type", "text/html; charset=utf-8")
	resp.Header.Set("Cache-Control", "no-store")
	return nil
}

// oldLoginAddress sends the former sign-in address on to the current one.
func oldLoginAddress(w http.ResponseWriter, r *http.Request) {
	to := loginPath
	if r.URL.RawQuery != "" {
		to += "?" + r.URL.RawQuery
	}
	http.Redirect(w, r, to, http.StatusMovedPermanently)
}

// isAppSignIn reports the application's own sign-in pages of the new interfaces.
func isAppSignIn(path string) bool {
	path = strings.TrimSuffix(path, "/")
	return path == "/desktop/login" || path == "/mobile/login"
}

func isPhone(r *http.Request) bool {
	ua := r.Header.Get("User-Agent")
	return strings.Contains(ua, "Mobi") || strings.Contains(ua, "Android")
}

// phonePage is the mobile page a phone gets instead of a desktop one: the desktop interfaces do
// not fit a phone screen. A case keeps its number; anything else opens the mobile start page.
func phonePage(r *http.Request) (string, bool) {
	if !isPage(r) || !isPhone(r) {
		return "", false
	}
	p := r.URL.Path
	switch {
	case p == "/":
		return "/mobile/", true
	case strings.HasPrefix(p, "/desktop/tickets/"):
		id := strings.SplitN(strings.TrimPrefix(p, "/desktop/tickets/"), "/", 2)[0]
		if _, err := strconv.Atoi(id); err == nil {
			return "/mobile/tickets/" + id, true
		}
		return "/mobile/", true
	case p == "/desktop" || strings.HasPrefix(p, "/desktop/"):
		return "/mobile/", true
	}
	return "", false
}

// englishAddress moves knowledge base addresses of Zammad's en-us to the installation's English,
// en, so earlier links keep working.
func englishAddress(r *http.Request) (string, bool) {
	p := r.URL.Path
	if r.Method != http.MethodGet || (p != "/help/en-us" && !strings.HasPrefix(p, "/help/en-us/")) {
		return "", false
	}
	to := "/help/en" + strings.TrimPrefix(p, "/help/en-us")
	if r.URL.RawQuery != "" {
		to += "?" + r.URL.RawQuery
	}
	return to, true
}
