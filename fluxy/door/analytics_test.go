// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

package main

import (
	"compress/gzip"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"
)

const umamiSrc = "https://stats.example.net/script.js"

func TestPagesCountViewsWithUmami(t *testing.T) {
	status := http.StatusOK
	contentType := "text/html; charset=utf-8"
	disposition := ""
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", contentType)
		w.Header().Set("Content-Security-Policy", "default-src 'self'; connect-src 'self' ws: wss:; script-src 'self' 'unsafe-eval'")
		if disposition != "" {
			w.Header().Set("Content-Disposition", disposition)
		}
		w.WriteHeader(status)
		w.Write([]byte("<html><head><title>x</title></head><body>app</body></html>"))
	}))
	defer app.Close()

	d := testDoor(t, app.URL)
	an, err := newAnalytics(umamiSrc, "site-1")
	if err != nil {
		t.Fatal(err)
	}
	d.analytics = an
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

	w := do("/desktop/", "text/html")
	body, csp := w.Body.String(), w.Header().Get("Content-Security-Policy")
	if strings.Count(body, umamiSrc) != 1 || !strings.Contains(body, `data-website-id="site-1"`) || !strings.Contains(body, "analytics-filter.js") {
		t.Errorf("page has no Umami tags: %q", body)
	}
	if !strings.Contains(body, `data-before-send="fluxyAnalyticsFilter"`) || !strings.Contains(body, `data-exclude-search="true"`) {
		t.Errorf("Umami tags do not filter: %q", body)
	}
	if !strings.Contains(csp, "script-src 'self' 'unsafe-eval' https://stats.example.net") || !strings.Contains(csp, "connect-src 'self' ws: wss: https://stats.example.net") {
		t.Errorf("policy does not allow Umami: %q", csp)
	}
	if w.Header().Get("Content-Length") != "" && w.Header().Get("Content-Length") != strconv.Itoa(len(body)) {
		t.Errorf("length %s for a body of %d", w.Header().Get("Content-Length"), len(body))
	}

	status = http.StatusNotFound
	if w := do("/no-such-page", "text/html"); strings.Count(w.Body.String(), umamiSrc) != 1 || !strings.Contains(w.Body.String(), "Page not found") {
		t.Errorf("error page: %.200q", w.Body.String())
	}
	status = http.StatusOK

	if w := do("/api/v1/tickets", "application/json"); strings.Contains(w.Body.String(), umamiSrc) {
		t.Error("an API answer got Umami tags")
	}
	disposition = "attachment; filename=a.html"
	if w := do("/desktop/file", "text/html"); strings.Contains(w.Body.String(), umamiSrc) {
		t.Error("a downloaded file got Umami tags")
	}
	disposition = ""

	r := httptest.NewRequest("GET", "/__door/login?e=signed-out", nil)
	lw := httptest.NewRecorder()
	h.ServeHTTP(lw, r)
	if !strings.Contains(lw.Body.String(), umamiSrc) || !strings.Contains(lw.Header().Get("Content-Security-Policy"), "https://stats.example.net") {
		t.Errorf("sign-in page: policy %q", lw.Header().Get("Content-Security-Policy"))
	}
}

func TestUmamiIsOffWithoutSettings(t *testing.T) {
	an, err := newAnalytics("", "")
	if err != nil || an.on() || an.tags("v") != "" || an.allowIn("script-src 'self'") != "script-src 'self'" {
		t.Errorf("analytics without settings: %+v %v", an, err)
	}
	if _, err := newAnalytics("http://stats.example.net/script.js", "x"); err == nil {
		t.Error("a plain http script was accepted")
	}
}

func TestCompressedPagesGetUmamiToo(t *testing.T) {
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html")
		if strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
			w.Header().Set("Content-Encoding", "gzip")
			zw := gzip.NewWriter(w)
			zw.Write([]byte("<html><head></head><body>zipped</body></html>"))
			zw.Close()
			return
		}
		w.Write([]byte("<html><head></head><body>plain</body></html>"))
	}))
	defer app.Close()
	d := testDoor(t, app.URL)
	d.analytics, _ = newAnalytics(umamiSrc, "site-1")
	r := httptest.NewRequest("GET", "/desktop/", nil)
	r.Header.Set("Accept", "text/html")
	r.Header.Set("Accept-Encoding", "gzip, br")
	r.AddCookie(&http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))})
	w := httptest.NewRecorder()
	d.routes().ServeHTTP(w, r)
	if !strings.Contains(w.Body.String(), umamiSrc) || w.Header().Get("Content-Encoding") != "" {
		t.Errorf("compressed page: encoding %q, body %.120q", w.Header().Get("Content-Encoding"), w.Body.String())
	}
}

func TestPagesWithoutAHeadElementGetUmamiAfterTheTitle(t *testing.T) {
	app := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html")
		w.Header().Set("Content-Security-Policy", "script-src 'self'")
		w.Write([]byte("<!DOCTYPE HTML><html><meta charset=utf-8><title>Help</title><div>kb</div>"))
	}))
	defer app.Close()
	d := testDoor(t, app.URL)
	d.analytics, _ = newAnalytics(umamiSrc, "site-1")
	r := httptest.NewRequest("GET", "/help/en-us", nil)
	r.Header.Set("Accept", "text/html")
	r.AddCookie(&http.Cookie{Name: cookieName, Value: d.sign("ann@example.com", now.Add(time.Minute))})
	w := httptest.NewRecorder()
	d.routes().ServeHTTP(w, r)
	body := w.Body.String()
	if !strings.Contains(body, "<title>Help</title><script src=\"/__door/static/analytics-filter.js") || !strings.Contains(w.Header().Get("Content-Security-Policy"), "https://stats.example.net") {
		t.Errorf("page without a head element: policy %q, body %.300q", w.Header().Get("Content-Security-Policy"), body)
	}
}
