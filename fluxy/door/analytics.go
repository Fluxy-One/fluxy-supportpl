// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

package main

import (
	"bytes"
	"fmt"
	"html"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
)

// analytics counts page views with Umami. It is cookieless and gets no case data: the filter
// script strips page titles and search terms before anything leaves the browser.
type analytics struct {
	src       string // address of the Umami script
	websiteID string
	origin    string // where the script and its reports come from, for the security policy
}

func newAnalytics(src, websiteID string) (analytics, error) {
	if src == "" || websiteID == "" {
		return analytics{}, nil
	}
	u, err := url.Parse(src)
	if err != nil || u.Scheme != "https" || u.Host == "" {
		return analytics{}, fmt.Errorf("DOOR_UMAMI_SRC is not an https URL: %q", src)
	}
	return analytics{src: src, websiteID: websiteID, origin: "https://" + u.Host}, nil
}

func (a analytics) on() bool { return a.src != "" }

// tags are the two script elements a page loads: the filter first, then Umami, which calls it.
func (a analytics) tags(version string) string {
	if !a.on() {
		return ""
	}
	return `<script src="/__door/static/analytics-filter.js?v=` + version + `"></script>` +
		`<script defer src="` + html.EscapeString(a.src) + `" data-website-id="` + html.EscapeString(a.websiteID) +
		`" data-exclude-search="true" data-before-send="fluxyAnalyticsFilter"></script>`
}

// allowIn adds the Umami origin to the script and connect sources of a security policy.
func (a analytics) allowIn(policy string) string {
	if !a.on() || policy == "" {
		return policy
	}
	parts := strings.Split(policy, ";")
	seen := map[string]bool{}
	for i, p := range parts {
		fields := strings.Fields(p)
		if len(fields) == 0 {
			continue
		}
		name := strings.ToLower(fields[0])
		if name == "script-src" || name == "connect-src" {
			parts[i] = " " + strings.Join(append(fields, a.origin), " ")
			seen[name] = true
		}
	}
	for _, name := range []string{"script-src", "connect-src"} {
		if !seen[name] {
			parts = append(parts, " "+name+" 'self' "+a.origin)
		}
	}
	return strings.TrimSpace(strings.Join(parts, ";"))
}

// isAppPage reports an HTML page of the application that a person opens, not a file they download.
func isAppPage(resp *http.Response) bool {
	return isPage(resp.Request) &&
		strings.HasPrefix(resp.Header.Get("Content-Type"), "text/html") &&
		resp.Header.Get("Content-Disposition") == "" &&
		resp.Header.Get("Content-Encoding") == ""
}

// addPageTags puts the door's scripts into an application page: the session guard always, and
// the analytics tags when they are set, which its security policy then allows.
func (d *door) addPageTags(resp *http.Response) error {
	if !isAppPage(resp) {
		return nil
	}
	body, err := io.ReadAll(resp.Body)
	resp.Body.Close()
	if err != nil {
		return err
	}
	if i := headEnd(body); i >= 0 {
		tags := `<script src="/__door/static/session-guard.js?v=` + d.version + `"></script>` + d.analytics.tags(d.version)
		body = append(body[:i:i], append([]byte(tags), body[i:]...)...)
		if d.analytics.on() {
			resp.Header.Set("Content-Security-Policy", d.analytics.allowIn(resp.Header.Get("Content-Security-Policy")))
		}
	}
	resp.Body = io.NopCloser(bytes.NewReader(body))
	resp.ContentLength = int64(len(body))
	resp.Header.Set("Content-Length", strconv.Itoa(len(body)))
	return nil
}

// headEnd is where the tags go: before </head>, or after </title> in pages that leave the head
// element implied, as the knowledge base does. -1: the page has neither.
func headEnd(body []byte) int {
	if i := bytes.Index(body, []byte("</head>")); i >= 0 {
		return i
	}
	if i := bytes.Index(body, []byte("</title>")); i >= 0 {
		return i + len("</title>")
	}
	return -1
}
