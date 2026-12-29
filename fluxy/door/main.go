// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// The door: the only public entrance to the support application.
// It signs people in with Google through Firebase Authentication, admits only the allowed ones,
// and forwards their requests to the private application with its own identity.
// Requests without a valid door session never reach the application, so they do not wake it.
package main

import (
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

type config struct {
	port           string
	upstream       string
	firebaseAPIKey string
	firebaseDomain string
	firebaseProj   string
	authOwnDomain  bool
	allowedDomains []string
	allowedEmails  []string
	cookieKey      []byte
	sessionTTL     time.Duration
	umamiSrc       string
	umamiWebsiteID string
}

func main() {
	cfg := config{
		port:           env("PORT", "8080"),
		upstream:       mustEnv("DOOR_UPSTREAM"),
		firebaseAPIKey: mustEnv("DOOR_FIREBASE_API_KEY"),
		firebaseDomain: mustEnv("DOOR_FIREBASE_AUTH_DOMAIN"),
		firebaseProj:   mustEnv("DOOR_FIREBASE_PROJECT_ID"),
		authOwnDomain:  os.Getenv("DOOR_AUTH_ON_OWN_DOMAIN") == "true",
		allowedDomains: list(os.Getenv("DOOR_ALLOWED_DOMAINS")),
		allowedEmails:  list(os.Getenv("DOOR_ALLOWED_EMAILS")),
		cookieKey:      []byte(mustEnv("DOOR_COOKIE_KEY")),
		sessionTTL:     12 * time.Hour,
		umamiSrc:       os.Getenv("DOOR_UMAMI_SRC"),
		umamiWebsiteID: os.Getenv("DOOR_UMAMI_WEBSITE_ID"),
	}
	if len(cfg.cookieKey) < 32 {
		log.Fatal("DOOR_COOKIE_KEY must be at least 32 bytes")
	}
	if len(cfg.allowedDomains) == 0 && len(cfg.allowedEmails) == 0 {
		log.Fatal("nobody is allowed: set DOOR_ALLOWED_DOMAINS or DOOR_ALLOWED_EMAILS")
	}

	d, err := newDoor(cfg)
	if err != nil {
		log.Fatal(err)
	}
	srv := &http.Server{
		Addr:              ":" + cfg.port,
		Handler:           d.routes(),
		ReadHeaderTimeout: 10 * time.Second,
	}
	log.Printf("door listening on :%s", cfg.port)
	log.Fatal(srv.ListenAndServe())
}

func env(name, fallback string) string {
	if v := os.Getenv(name); v != "" {
		return v
	}
	return fallback
}

func mustEnv(name string) string {
	v := os.Getenv(name)
	if v == "" {
		log.Fatalf("%s is not set", name)
	}
	return v
}

func list(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		if p = strings.ToLower(strings.TrimSpace(p)); p != "" {
			out = append(out, p)
		}
	}
	return out
}
