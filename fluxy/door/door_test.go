// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

package main

import (
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"math/big"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

type fixedToken string

func (f fixedToken) token(context.Context) (string, error) { return string(f), nil }

var now = time.Date(2026, 12, 18, 12, 0, 0, 0, time.UTC)

func testDoor(t *testing.T, upstream string) *door {
	t.Helper()
	d, err := newDoor(config{
		upstream:       upstream,
		firebaseAPIKey: "key",
		firebaseDomain: "example.firebaseapp.com",
		firebaseProj:   "proj",
		allowedDomains: []string{"example.com"},
		allowedEmails:  []string{"guest@example.org"},
		cookieKey:      []byte(strings.Repeat("k", 32)),
		sessionTTL:     time.Hour,
	})
	if err != nil {
		t.Fatal(err)
	}
	d.tokens = fixedToken("door-token")
	d.now = func() time.Time { return now }
	return d
}

func TestAllowed(t *testing.T) {
	d := testDoor(t, "http://app")
	for email, want := range map[string]bool{
		"ann@example.com":           true,
		"Ann@Example.Com":           true,
		"guest@example.org":         true,
		"ann@example.org":           false,
		"ann@example.com.evil.test": false,
		"example.com":               false,
	} {
		if got := d.allowed(email); got != want {
			t.Errorf("allowed(%q) = %v, want %v", email, got, want)
		}
	}
}

func TestSignedCookie(t *testing.T) {
	d := testDoor(t, "http://app")
	v := d.sign("ann@example.com", now.Add(time.Minute))
	if got, err := d.verifySigned(v, now); err != nil || got != "ann@example.com" {
		t.Fatalf("valid cookie: %q, %v", got, err)
	}
	if _, err := d.verifySigned(v, now.Add(2*time.Minute)); err == nil {
		t.Error("expired cookie accepted")
	}
	payload, _, _ := strings.Cut(v, ".")
	forged := base64.RawURLEncoding.EncodeToString([]byte("boss@example.com|9999999999"))
	if _, err := d.verifySigned(forged+v[len(payload):], now); err == nil {
		t.Error("forged cookie accepted")
	}
}

func TestGuardAndProxy(t *testing.T) {
	var seen http.Header
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		seen = r.Header.Clone()
		w.Write([]byte("app"))
	}))
	defer app.Close()
	h := testDoor(t, app.URL).routes()
	d := testDoor(t, app.URL)
	cookie := &http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))}

	t.Run("page without session goes to sign-in", func(t *testing.T) {
		r := httptest.NewRequest("GET", "/", nil)
		r.Header.Set("Accept", "text/html")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != http.StatusSeeOther || w.Header().Get("Location") != "/login" {
			t.Fatalf("got %d %q", w.Code, w.Header().Get("Location"))
		}
	})
	t.Run("API without session is refused and never reaches the app", func(t *testing.T) {
		seen = nil
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", "/api/v1/users/me", nil))
		if w.Code != http.StatusUnauthorized || seen != nil {
			t.Fatalf("got %d, app reached: %v", w.Code, seen != nil)
		}
	})
	t.Run("password sign-in is closed", func(t *testing.T) {
		r := httptest.NewRequest("POST", "/api/v1/signin", nil)
		r.AddCookie(cookie)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != http.StatusForbidden {
			t.Fatalf("got %d", w.Code)
		}
	})
	t.Run("visitor cannot claim an identity", func(t *testing.T) {
		r := httptest.NewRequest("GET", "/auth/sso", nil)
		r.AddCookie(cookie)
		r.AddCookie(&http.Cookie{Name: "_zammad_session", Value: "z"})
		r.Header.Set("X-Forwarded-User", "boss@example.com")
		r.Header.Set("Remote-User", "boss@example.com")
		r.Header.Set("Authorization", "Bearer visitor")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != http.StatusOK {
			t.Fatalf("got %d", w.Code)
		}
		if got := seen.Values("X-Forwarded-User"); len(got) != 1 || got[0] != "ann@example.com" {
			t.Errorf("X-Forwarded-User = %v", got)
		}
		if seen.Get("Remote-User") != "" {
			t.Error("Remote-User passed through")
		}
		if seen.Get("X-Serverless-Authorization") != "Bearer door-token" {
			t.Errorf("X-Serverless-Authorization = %q", seen.Get("X-Serverless-Authorization"))
		}
		if seen.Get("Authorization") != "" {
			t.Errorf("Authorization reached the application: %q", seen.Get("Authorization"))
		}
		if c := seen.Get("Cookie"); strings.Contains(c, cookieName) || !strings.Contains(c, "_zammad_session=z") {
			t.Errorf("Cookie = %q", c)
		}
	})
	t.Run("removed from the allow list loses access at once", func(t *testing.T) {
		r := httptest.NewRequest("GET", "/api/v1/users/me", nil)
		r.AddCookie(&http.Cookie{Name: cookieName, Value: d.sign("ann@example.org", now.Add(time.Minute))})
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != http.StatusUnauthorized {
			t.Fatalf("got %d", w.Code)
		}
	})
	t.Run("sign-in page and its files are served", func(t *testing.T) {
		for _, p := range []string{"/login", "/__door/static/login.js", "/__door/static/login.css"} {
			w := httptest.NewRecorder()
			h.ServeHTTP(w, httptest.NewRequest("GET", p, nil))
			if w.Code != http.StatusOK {
				t.Errorf("%s: %d", p, w.Code)
			}
		}
	})
}

func TestVerifyIDToken(t *testing.T) {
	key, _ := rsa.GenerateKey(rand.Reader, 2048)
	tmpl := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "t"}, NotBefore: now.Add(-time.Hour), NotAfter: now.Add(time.Hour)}
	der, _ := x509.CreateCertificate(rand.Reader, tmpl, tmpl, &key.PublicKey, key)
	certs, _ := json.Marshal(map[string]string{"k1": string(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}))})
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.Write(certs) }))
	defer srv.Close()
	v := newTokenVerifier("proj")
	v.certsURL = srv.URL

	mint := func(mod func(m map[string]any)) string {
		m := map[string]any{
			"iss": "https://securetoken.google.com/proj", "aud": "proj", "sub": "u1",
			"iat": now.Unix(), "exp": now.Add(time.Hour).Unix(), "auth_time": now.Unix(),
			"email": "ann@example.com", "email_verified": true,
			"firebase": map[string]any{"sign_in_provider": "google.com"},
		}
		mod(m)
		h, _ := json.Marshal(map[string]string{"alg": "RS256", "kid": "k1"})
		c, _ := json.Marshal(m)
		in := base64.RawURLEncoding.EncodeToString(h) + "." + base64.RawURLEncoding.EncodeToString(c)
		sum := sha256.Sum256([]byte(in))
		sig, _ := rsa.SignPKCS1v15(rand.Reader, key, crypto.SHA256, sum[:])
		return in + "." + base64.RawURLEncoding.EncodeToString(sig)
	}

	if c, err := v.verify(context.Background(), mint(func(map[string]any) {}), now); err != nil || c.Email != "ann@example.com" {
		t.Fatalf("valid token: %v", err)
	}
	for name, mod := range map[string]func(map[string]any){
		"other project":    func(m map[string]any) { m["aud"] = "other" },
		"wrong issuer":     func(m map[string]any) { m["iss"] = "https://evil.example" },
		"expired":          func(m map[string]any) { m["exp"] = now.Add(-time.Second).Unix() },
		"old sign-in":      func(m map[string]any) { m["auth_time"] = now.Add(-10 * time.Minute).Unix() },
		"password sign-in": func(m map[string]any) { m["firebase"] = map[string]any{"sign_in_provider": "password"} },
		"email unverified": func(m map[string]any) { m["email_verified"] = false },
	} {
		if _, err := v.verify(context.Background(), mint(mod), now); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	good := mint(func(map[string]any) {})
	if _, err := v.verify(context.Background(), good[:len(good)-4]+"AAAA", now); err == nil {
		t.Error("tampered signature accepted")
	}
}

func TestWaysBackToSignIn(t *testing.T) {
	status := http.StatusOK
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(status)
	}))
	defer app.Close()
	d := testDoor(t, app.URL)
	h := d.routes()
	good := &http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))}

	do := func(method, path string, c *http.Cookie) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, path, nil)
		r.Header.Set("Accept", "text/html")
		if c != nil {
			r.AddCookie(c)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	expectLogin := func(t *testing.T, w *httptest.ResponseRecorder, want string, cleared bool) {
		t.Helper()
		if w.Code != http.StatusSeeOther || w.Header().Get("Location") != want {
			t.Fatalf("got %d %q, want %q", w.Code, w.Header().Get("Location"), want)
		}
		if got := strings.Contains(w.Header().Get("Set-Cookie"), cookieName+"=;"); got != cleared {
			t.Errorf("session cleared = %v, want %v", got, cleared)
		}
	}

	t.Run("no application account", func(t *testing.T) {
		status = http.StatusUnauthorized
		expectLogin(t, do("GET", "/auth/sso", good), "/login?e=no-account", true)
	})
	t.Run("application error", func(t *testing.T) {
		status = http.StatusInternalServerError
		expectLogin(t, do("GET", "/auth/sso", good), "/login?e=app-unavailable", false)
	})
	t.Run("ended session", func(t *testing.T) {
		old := &http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(-time.Minute))}
		expectLogin(t, do("GET", "/", old), "/login?e=session-ended", true)
	})
	t.Run("sign-in page while signed in", func(t *testing.T) {
		w := do("GET", "/login", good)
		if w.Code != http.StatusSeeOther || w.Header().Get("Location") != "/auth/sso" {
			t.Fatalf("got %d %q", w.Code, w.Header().Get("Location"))
		}
	})
	t.Run("sign out", func(t *testing.T) {
		expectLogin(t, do("GET", "/__door/logout", good), "/login?e=signed-out", true)
	})
	t.Run("signing out of the application ends the door session", func(t *testing.T) {
		status = http.StatusOK
		w := do("DELETE", "/api/v1/signout", good)
		if !strings.Contains(w.Header().Get("Set-Cookie"), cookieName+"=;") {
			t.Errorf("Set-Cookie = %q", w.Header().Get("Set-Cookie"))
		}
	})
}

func TestNewInterfaceSignOut(t *testing.T) {
	answer := `{"data":{"logout":{"success":true,"externalLogoutUrl":null,"__typename":"LogoutPayload"}}}`
	var gotEncoding string
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotEncoding = r.Header.Get("Accept-Encoding")
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(answer))
	}))
	defer app.Close()
	d := testDoor(t, app.URL)
	h := d.routes()
	good := &http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))}

	post := func(body string) *httptest.ResponseRecorder {
		r := httptest.NewRequest("POST", "/graphql", strings.NewReader(body))
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("Accept-Encoding", "gzip")
		r.AddCookie(good)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	logout := func(t *testing.T, w *httptest.ResponseRecorder) map[string]any {
		t.Helper()
		var got struct {
			Data struct {
				Logout map[string]any `json:"logout"`
			} `json:"data"`
		}
		if err := json.Unmarshal(w.Body.Bytes(), &got); err != nil {
			t.Fatalf("answer is not JSON: %v: %s", err, w.Body.String())
		}
		return got.Data.Logout
	}
	cleared := func(w *httptest.ResponseRecorder) bool {
		return strings.Contains(w.Header().Get("Set-Cookie"), cookieName+"=;")
	}

	t.Run("sign-out ends the door session and names the signed-out page", func(t *testing.T) {
		w := post(`{"operationName":"logout","variables":{},"query":"mutation logout { logout { success externalLogoutUrl } }"}`)
		got := logout(t, w)
		if !cleared(w) || got["externalLogoutUrl"] != signedOutPage || got["success"] != true || got["__typename"] != "LogoutPayload" {
			t.Fatalf("cleared = %v, answer = %v", cleared(w), got)
		}
		if gotEncoding != "identity" {
			t.Errorf("application was asked for a compressed answer: %q", gotEncoding)
		}
	})
	t.Run("a sign-out address of the application is kept", func(t *testing.T) {
		answer = `{"data":{"logout":{"success":true,"externalLogoutUrl":"https://idp.example.com/slo"}}}`
		w := post(`{"operationName":"logout","variables":{},"query":"mutation logout { logout { success externalLogoutUrl } }"}`)
		if got := logout(t, w); !cleared(w) || got["externalLogoutUrl"] != "https://idp.example.com/slo" {
			t.Fatalf("cleared = %v, answer = %v", cleared(w), got)
		}
	})
	t.Run("a failed sign-out changes nothing", func(t *testing.T) {
		answer = `{"data":{"logout":null},"errors":[{"message":"no"}]}`
		w := post(`{"operationName":"logout","variables":{},"query":"mutation logout { logout { success externalLogoutUrl } }"}`)
		if cleared(w) || w.Body.String() != answer {
			t.Fatalf("cleared = %v, answer = %s", cleared(w), w.Body.String())
		}
	})
	t.Run("any other operation passes untouched", func(t *testing.T) {
		answer = `{"data":{"currentUser":{"id":"1"}}}`
		w := post(`{"operationName":"currentUser","variables":{},"query":"query currentUser { currentUser { id } }"}`)
		if cleared(w) || w.Body.String() != answer || gotEncoding != "gzip" {
			t.Fatalf("cleared = %v, encoding = %q, answer = %s", cleared(w), gotEncoding, w.Body.String())
		}
	})
	t.Run("a batch passes untouched", func(t *testing.T) {
		w := post(`[{"operationName":"logout","query":"mutation logout { logout { success } }"}]`)
		if cleared(w) || w.Body.String() != answer {
			t.Fatalf("cleared = %v, answer = %s", cleared(w), w.Body.String())
		}
	})
}

func TestApplicationUnreachable(t *testing.T) {
	d := testDoor(t, "http://127.0.0.1:1")
	h := d.routes()
	good := &http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))}
	r := httptest.NewRequest("GET", "/desktop/", nil)
	r.Header.Set("Accept", "text/html")
	r.AddCookie(good)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != http.StatusSeeOther || w.Header().Get("Location") != "/login?e=app-unavailable" {
		t.Fatalf("page: got %d %q", w.Code, w.Header().Get("Location"))
	}
	r = httptest.NewRequest("GET", "/api/v1/users/me", nil)
	r.AddCookie(good)
	w = httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != http.StatusBadGateway {
		t.Fatalf("api: got %d", w.Code)
	}
}

func TestSignInLandsInNewInterface(t *testing.T) {
	loc := "/#"
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Location", loc)
		w.WriteHeader(http.StatusFound)
	}))
	defer app.Close()
	d := testDoor(t, app.URL)
	h := d.routes()
	good := &http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))}
	for _, tc := range []struct{ from, want string }{
		{"/#", "/desktop/"},
		{"https://support.example.org/", "/desktop/"},
		{"/desktop/tickets/1", "/desktop/tickets/1"},
		{"/mobile/", "/mobile/"},
	} {
		loc = tc.from
		r := httptest.NewRequest("GET", "/auth/sso", nil)
		r.AddCookie(good)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if got := w.Header().Get("Location"); got != tc.want {
			t.Errorf("%q: Location = %q, want %q", tc.from, got, tc.want)
		}
	}
}

func TestSiteIconsAreTheDoorsOwn(t *testing.T) {
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		t.Errorf("the application was asked for %s", r.URL.Path)
	}))
	defer app.Close()
	d := testDoor(t, app.URL)
	h := d.routes()
	good := &http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))}
	for path := range siteIcons {
		for _, c := range []*http.Cookie{nil, good} {
			r := httptest.NewRequest("GET", path, nil)
			if c != nil {
				r.AddCookie(c)
			}
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if w.Code != http.StatusOK || w.Body.Len() == 0 {
				t.Errorf("%s (signed in: %v): got %d, %d bytes", path, c != nil, w.Code, w.Body.Len())
			}
		}
	}
}

func TestSignInPageNamesItsFilesByVersion(t *testing.T) {
	d := testDoor(t, "http://127.0.0.1:1")
	w := httptest.NewRecorder()
	d.routes().ServeHTTP(w, httptest.NewRequest("GET", "/login", nil))
	body := w.Body.String()
	if len(d.version) != 12 {
		t.Fatalf("version = %q", d.version)
	}
	for _, want := range []string{"login.css?v=" + d.version, "login.js?v=" + d.version, "favicon.svg?v=" + d.version} {
		if !strings.Contains(body, want) {
			t.Errorf("the page does not reference %s", want)
		}
	}
}

func TestOpeningTheSiteLandsOnTheDevicesInterface(t *testing.T) {
	asked := ""
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		asked = r.URL.Path
	}))
	defer app.Close()
	d := testDoor(t, app.URL)
	h := d.routes()
	good := &http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))}
	phone := "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36"
	laptop := "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"
	for _, tc := range []struct{ name, path, ua, referer, want string }{
		{"phone types the address", "/", phone, "", "/mobile/"},
		{"laptop types the address", "/", laptop, "", "/desktop/"},
		{"link from another site", "/", laptop, "https://mail.example.org/", "/desktop/"},
		{"admin link inside the site", "/", laptop, "https://example.com/desktop/", ""},
		{"old interface on purpose", "/?admin", laptop, "", ""},
		{"deep link on a laptop", "/desktop/tickets/1", laptop, "", ""},
		{"deep link on a phone", "/desktop/tickets/1", phone, "", "/mobile/tickets/1"},
		{"old interface on a phone", "/?admin", phone, "", "/mobile/"},
		{"desktop page on a phone", "/desktop/tickets/view/my_assigned", phone, "", "/mobile/"},
		{"mobile page on a phone", "/mobile/tickets/1", phone, "", ""},
	} {
		asked = ""
		r := httptest.NewRequest("GET", tc.path, nil)
		r.Header.Set("Accept", "text/html")
		r.Header.Set("User-Agent", tc.ua)
		if tc.referer != "" {
			r.Header.Set("Referer", tc.referer)
		}
		r.AddCookie(good)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if tc.want == "" {
			if asked == "" {
				t.Errorf("%s: not passed to the application (%d %q)", tc.name, w.Code, w.Header().Get("Location"))
			}
			continue
		}
		if w.Code != http.StatusSeeOther || w.Header().Get("Location") != tc.want {
			t.Errorf("%s: got %d %q, want %q", tc.name, w.Code, w.Header().Get("Location"), tc.want)
		}
	}
}

func TestSignInOnAPhoneLandsInTheMobileInterface(t *testing.T) {
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Location", "/#")
		w.WriteHeader(http.StatusFound)
	}))
	defer app.Close()
	d := testDoor(t, app.URL)
	h := d.routes()
	r := httptest.NewRequest("GET", "/auth/sso", nil)
	r.Header.Set("User-Agent", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148")
	r.AddCookie(&http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))})
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if got := w.Header().Get("Location"); got != "/mobile/" {
		t.Errorf("Location = %q, want /mobile/", got)
	}
}

func TestMobileManifestIsFluxys(t *testing.T) {
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		t.Errorf("the application was asked for %s", r.URL.Path)
	}))
	defer app.Close()
	d := testDoor(t, app.URL)
	h := d.routes()
	for _, c := range []*http.Cookie{nil, {Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))}} {
		r := httptest.NewRequest("GET", "/mobile/manifest.webmanifest", nil)
		if c != nil {
			r.AddCookie(c)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		var m struct {
			Name      string `json:"name"`
			ShortName string `json:"short_name"`
			StartURL  string `json:"start_url"`
		}
		if err := json.Unmarshal(w.Body.Bytes(), &m); err != nil || w.Code != http.StatusOK {
			t.Fatalf("got %d %q: %v", w.Code, w.Body.String(), err)
		}
		if m.Name != "Fluxy Support" || m.ShortName != "Fluxy" || m.StartURL != "/mobile/" {
			t.Errorf("manifest = %+v", m)
		}
	}
}

func TestApplicationErrorPagesAreFluxys(t *testing.T) {
	status := http.StatusNotFound
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html")
		w.WriteHeader(status)
		w.Write([]byte("<h1>404: Requested resource was not found</h1> Phoenix Zammad"))
	}))
	defer app.Close()
	d := testDoor(t, app.URL)
	h := d.routes()
	good := &http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))}
	do := func(path, accept string) *httptest.ResponseRecorder {
		r := httptest.NewRequest("GET", path, nil)
		r.Header.Set("Accept", accept)
		r.AddCookie(good)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	for _, tc := range []struct {
		code int
		want string
	}{
		{http.StatusNotFound, "Page not found"},
		{http.StatusForbidden, "No access to this page"},
		{http.StatusUnprocessableEntity, "This request could not be processed"},
		{http.StatusInternalServerError, "Fluxy Support did not open"},
	} {
		status = tc.code
		w := do("/no-such-page", "text/html")
		body := w.Body.String()
		if w.Code != tc.code || !strings.Contains(body, tc.want) || strings.Contains(body, "Zammad") || strings.Contains(body, "Phoenix") {
			t.Errorf("%d: got %d, body %.120q", tc.code, w.Code, body)
		}
	}
	status = http.StatusNotFound
	if w := do("/api/v1/nothing", "application/json"); !strings.Contains(w.Body.String(), "Phoenix") {
		t.Error("an API answer was replaced")
	}
}

func TestApplicationSignInPagesLeadToGoogleSignIn(t *testing.T) {
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html")
		w.Write([]byte("<html><head><title>a</title></head><body>app</body></html>"))
	}))
	defer app.Close()
	d := testDoor(t, app.URL)
	h := d.routes()
	good := &http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))}
	for _, p := range []string{"/mobile/login", "/desktop/login", "/mobile/login/"} {
		r := httptest.NewRequest("GET", p, nil)
		r.Header.Set("Accept", "text/html")
		r.AddCookie(good)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != http.StatusSeeOther || w.Header().Get("Location") != "/auth/sso" {
			t.Errorf("%s: got %d %q", p, w.Code, w.Header().Get("Location"))
		}
	}
	r := httptest.NewRequest("GET", "/desktop/", nil)
	r.Header.Set("Accept", "text/html")
	r.AddCookie(good)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if !strings.Contains(w.Body.String(), "/__door/static/session-guard.js") {
		t.Errorf("page has no session guard: %.200q", w.Body.String())
	}
	w = httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("GET", "/__door/login?e=signed-out", nil))
	if w.Code != http.StatusMovedPermanently || w.Header().Get("Location") != "/login?e=signed-out" {
		t.Errorf("old sign-in address: got %d %q", w.Code, w.Header().Get("Location"))
	}
}

func TestKnowledgeBaseEnUsAddressesMoveToEnglish(t *testing.T) {
	d := testDoor(t, "http://127.0.0.1:1")
	good := &http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))}
	for path, want := range map[string]string{
		"/help/en-us":               "/help/en",
		"/help/en-us/1-start/2-faq": "/help/en/1-start/2-faq",
		"/help/en-us/tag/x?page=2":  "/help/en/tag/x?page=2",
	} {
		r := httptest.NewRequest("GET", path, nil)
		r.AddCookie(good)
		w := httptest.NewRecorder()
		d.routes().ServeHTTP(w, r)
		if w.Code != http.StatusMovedPermanently || w.Header().Get("Location") != want {
			t.Errorf("%s: got %d %q", path, w.Code, w.Header().Get("Location"))
		}
	}
}

func TestSignInWindowOnTheSitesOwnAddress(t *testing.T) {
	var got *http.Request
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got = r.Clone(r.Context())
		w.Write([]byte("helper page"))
	}))
	defer provider.Close()
	providerURL, _ := url.Parse(provider.URL)

	t.Run("off: the provider's address, no helper pages here", func(t *testing.T) {
		d := testDoor(t, "http://app")
		rec := httptest.NewRecorder()
		d.routes().ServeHTTP(rec, httptest.NewRequest("GET", "https://support.example/login", nil))
		if !strings.Contains(rec.Body.String(), `data-auth-domain="example.firebaseapp.com"`) {
			t.Fatal("the sign-in page does not name the provider's address")
		}
		rec = httptest.NewRecorder()
		d.routes().ServeHTTP(rec, httptest.NewRequest("GET", "https://support.example/__/auth/handler", nil))
		if rec.Code == http.StatusOK || got != nil {
			t.Fatalf("helper page without the setting: status %d, the guard should stop it", rec.Code)
		}
	})

	t.Run("on: this site's address, helper pages come from the provider", func(t *testing.T) {
		d := testDoor(t, "http://app")
		d.cfg.authOwnDomain = true
		d.authHost = providerURL

		rec := httptest.NewRecorder()
		d.routes().ServeHTTP(rec, httptest.NewRequest("GET", "https://support.example/login", nil))
		if !strings.Contains(rec.Body.String(), `data-auth-domain="support.example"`) {
			t.Fatal("the sign-in page does not name this site's address")
		}
		if csp := rec.Header().Get("Content-Security-Policy"); !strings.Contains(csp, "frame-src 'self' https://accounts.google.com") {
			t.Fatalf("frames of this site are not allowed: %s", csp)
		}

		req := httptest.NewRequest("GET", "https://support.example/__/auth/handler?apiKey=key", nil)
		req.AddCookie(&http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Hour))})
		req.Header.Set("Authorization", "Bearer visitor")
		rec = httptest.NewRecorder()
		d.routes().ServeHTTP(rec, req)
		if rec.Code != http.StatusOK || rec.Body.String() != "helper page" {
			t.Fatalf("helper page: status %d, body %q", rec.Code, rec.Body.String())
		}
		if got == nil || got.URL.Path != "/__/auth/handler" || got.URL.RawQuery != "apiKey=key" || got.Host != providerURL.Host {
			t.Fatalf("the provider got %+v", got)
		}
		if got.Header.Get("Cookie") != "" || got.Header.Get("Authorization") != "" {
			t.Fatal("the visitor's session went to the provider")
		}
	})
}

func TestSignInReturnsToThePageThePersonWasOn(t *testing.T) {
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Location", "/")
		w.WriteHeader(http.StatusFound)
	}))
	defer app.Close()
	d := testDoor(t, app.URL)
	h := d.routes()
	good := &http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))}

	page := func(path string, cookies ...*http.Cookie) *httptest.ResponseRecorder {
		r := httptest.NewRequest("GET", path, nil)
		r.Header.Set("Accept", "text/html")
		for _, c := range cookies {
			r.AddCookie(c)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	kept := func(w *httptest.ResponseRecorder) *http.Cookie {
		for _, c := range w.Result().Cookies() {
			if c.Name == returnCookie && c.MaxAge > 0 {
				return c
			}
		}
		return nil
	}

	t.Run("a page asked for without a session is kept and opened after sign-in", func(t *testing.T) {
		w := page("/desktop/tickets/7?tab=reply")
		if w.Code != http.StatusSeeOther || w.Header().Get("Location") != "/login" {
			t.Fatalf("got %d %q", w.Code, w.Header().Get("Location"))
		}
		c := kept(w)
		if c == nil {
			t.Fatal("the page was not kept")
		}
		after := page("/auth/sso", good, c)
		if got := after.Header().Get("Location"); got != "/desktop/tickets/7?tab=reply" {
			t.Errorf("Location = %q", got)
		}
		if !strings.Contains(strings.Join(after.Header().Values("Set-Cookie"), "\n"), returnCookie+"=;") {
			t.Errorf("the kept page was not cleared: %q", after.Header().Values("Set-Cookie"))
		}
	})

	t.Run("an ended session keeps the page too", func(t *testing.T) {
		old := &http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(-time.Minute))}
		w := page("/desktop/tickets/7", old)
		if w.Header().Get("Location") != "/login?e=session-ended" || kept(w) == nil {
			t.Errorf("got %q, kept %v", w.Header().Get("Location"), kept(w))
		}
	})

	t.Run("without a kept page sign-in opens the start page", func(t *testing.T) {
		if got := page("/auth/sso", good).Header().Get("Location"); got != "/desktop/" {
			t.Errorf("Location = %q", got)
		}
	})

	t.Run("pages that are not worth returning to are not kept", func(t *testing.T) {
		for _, path := range []string{"/", "/desktop/", "/mobile", "/desktop/login", "/desktop/logout", "/mobile/logout", "/auth/sso"} {
			if c := kept(page(path)); c != nil {
				t.Errorf("%s was kept as %q", path, c.Value)
			}
		}
	})

	t.Run("an address written by somebody else is used only if it is a page of this site", func(t *testing.T) {
		for _, tc := range []struct{ kept, want string }{
			{"/desktop/tickets/7", "/desktop/tickets/7"},
			{"/#ticket/zoom/7", "/#ticket/zoom/7"},
			{"https://evil.example/", "/desktop/"},
			{"//evil.example/", "/desktop/"},
			{"/\\evil.example/", "/desktop/"},
			{"/desktop/x\r\nSet-Cookie: a=b", "/desktop/"},
			{"/login?e=signed-out", "/desktop/"},
			{"/#logout", "/desktop/"},
			{"/auth/sso", "/desktop/"},
			{"/api/v1/users", "/desktop/"},
			{"desktop/tickets/7", "/desktop/"},
			{"%zz", "/desktop/"},
		} {
			value := tc.kept
			if tc.kept != "%zz" {
				value = url.QueryEscape(tc.kept)
			}
			got := page("/auth/sso", good, &http.Cookie{Name: returnCookie, Value: value}).Header().Get("Location")
			if got != tc.want {
				t.Errorf("%q: Location = %q, want %q", tc.kept, got, tc.want)
			}
		}
	})
}

func TestTheDoorMarksItsOwnRefusals(t *testing.T) {
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
	}))
	defer app.Close()
	d := testDoor(t, app.URL)
	h := d.routes()

	request := func(c *http.Cookie) *httptest.ResponseRecorder {
		r := httptest.NewRequest("POST", "/graphql", strings.NewReader(`{"operationName":"ticket"}`))
		r.Header.Set("Accept", "application/json")
		if c != nil {
			r.AddCookie(c)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}

	t.Run("no door session", func(t *testing.T) {
		w := request(nil)
		if w.Code != http.StatusUnauthorized || w.Header().Get(sessionHeader) != "none" {
			t.Errorf("got %d, %s = %q", w.Code, sessionHeader, w.Header().Get(sessionHeader))
		}
		if len(w.Result().Cookies()) != 0 {
			t.Errorf("a request of a page is not a page to return to: %v", w.Result().Cookies())
		}
	})
	t.Run("a 401 of the application is not the door's", func(t *testing.T) {
		w := request(&http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))})
		if w.Code != http.StatusUnauthorized || w.Header().Get(sessionHeader) != "" {
			t.Errorf("got %d, %s = %q", w.Code, sessionHeader, w.Header().Get(sessionHeader))
		}
	})
}

func TestSessionGuardScript(t *testing.T) {
	b, err := web.ReadFile("web/static/session-guard.js")
	if err != nil {
		t.Fatal(err)
	}
	script := string(b)
	for _, want := range []string{"'" + returnCookie + "'", "'" + sessionHeader + "'", "'/login?e=session-ended'", "'/auth/sso'"} {
		if !strings.Contains(script, want) {
			t.Errorf("the script does not hold %s, which the door relies on", want)
		}
	}
}
