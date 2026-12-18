// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

package main

import (
	"context"
	"crypto"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"
)

// Google publishes the keys that sign Firebase ID tokens here.
const firebaseCertsURL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken%40system.gserviceaccount.com"

// A sign-in older than this is not accepted, so an old token cannot be replayed into a new session.
const maxSignInAge = 5 * time.Minute

type idClaims struct {
	Iss           string `json:"iss"`
	Aud           string `json:"aud"`
	Sub           string `json:"sub"`
	Exp           int64  `json:"exp"`
	Iat           int64  `json:"iat"`
	AuthTime      int64  `json:"auth_time"`
	Email         string `json:"email"`
	EmailVerified bool   `json:"email_verified"`
	Firebase      struct {
		SignInProvider string `json:"sign_in_provider"`
	} `json:"firebase"`
}

type tokenVerifier struct {
	project  string
	client   *http.Client
	certsURL string

	mu      sync.Mutex
	keys    map[string]*rsa.PublicKey
	expires time.Time
}

func newTokenVerifier(project string) *tokenVerifier {
	return &tokenVerifier{project: project, client: &http.Client{Timeout: 10 * time.Second}, certsURL: firebaseCertsURL}
}

func (v *tokenVerifier) verify(ctx context.Context, token string, now time.Time) (*idClaims, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return nil, errors.New("token is malformed")
	}
	var head struct {
		Alg string `json:"alg"`
		Kid string `json:"kid"`
	}
	if err := decodePart(parts[0], &head); err != nil || head.Alg != "RS256" || head.Kid == "" {
		return nil, errors.New("token header is not RS256 with a key id")
	}
	key, err := v.key(ctx, head.Kid, now)
	if err != nil {
		return nil, err
	}
	sig, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil {
		return nil, errors.New("token signature is malformed")
	}
	sum := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
	if err := rsa.VerifyPKCS1v15(key, crypto.SHA256, sum[:], sig); err != nil {
		return nil, errors.New("token signature does not match")
	}
	var c idClaims
	if err := decodePart(parts[1], &c); err != nil {
		return nil, errors.New("token claims are malformed")
	}
	n := now.Unix()
	switch {
	case c.Aud != v.project:
		return nil, fmt.Errorf("token is for another project: %q", c.Aud)
	case c.Iss != "https://securetoken.google.com/"+v.project:
		return nil, errors.New("token issuer is wrong")
	case c.Sub == "":
		return nil, errors.New("token has no subject")
	case n >= c.Exp:
		return nil, errors.New("token has expired")
	case c.Iat > n+60 || c.AuthTime > n+60:
		return nil, errors.New("token is from the future")
	case n-c.AuthTime > int64(maxSignInAge.Seconds()):
		return nil, errors.New("sign-in is too old")
	case c.Firebase.SignInProvider != "google.com":
		return nil, fmt.Errorf("sign-in provider is %q, not Google", c.Firebase.SignInProvider)
	case c.Email == "" || !c.EmailVerified:
		return nil, errors.New("email is missing or not verified")
	}
	return &c, nil
}

func decodePart(s string, out any) error {
	b, err := base64.RawURLEncoding.DecodeString(s)
	if err != nil {
		return err
	}
	return json.Unmarshal(b, out)
}

func (v *tokenVerifier) key(ctx context.Context, kid string, now time.Time) (*rsa.PublicKey, error) {
	v.mu.Lock()
	defer v.mu.Unlock()
	if k, ok := v.keys[kid]; ok && now.Before(v.expires) {
		return k, nil
	}
	req, _ := http.NewRequestWithContext(ctx, http.MethodGet, v.certsURL, nil)
	resp, err := v.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("fetching signing keys: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("fetching signing keys: HTTP %d", resp.StatusCode)
	}
	var certs map[string]string
	if err := json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&certs); err != nil {
		return nil, fmt.Errorf("reading signing keys: %w", err)
	}
	keys := map[string]*rsa.PublicKey{}
	for id, p := range certs {
		block, _ := pem.Decode([]byte(p))
		if block == nil {
			continue
		}
		cert, err := x509.ParseCertificate(block.Bytes)
		if err != nil {
			continue
		}
		if pub, ok := cert.PublicKey.(*rsa.PublicKey); ok {
			keys[id] = pub
		}
	}
	v.keys, v.expires = keys, now.Add(time.Hour)
	k, ok := keys[kid]
	if !ok {
		return nil, errors.New("token key id is unknown")
	}
	return k, nil
}

// tokenSource gives the door's identity token for the application, which accepts only callers with
// the invoker role.
type tokenSource interface {
	token(ctx context.Context) (string, error)
}

type metadataTokens struct {
	audience string
	client   *http.Client

	mu      sync.Mutex
	value   string
	expires time.Time
}

func newMetadataTokens(audience string) *metadataTokens {
	return &metadataTokens{audience: audience, client: &http.Client{Timeout: 5 * time.Second}}
}

func (m *metadataTokens) token(ctx context.Context) (string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.value != "" && time.Now().Before(m.expires) {
		return m.value, nil
	}
	u := "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?audience=" + url.QueryEscape(m.audience)
	req, _ := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	req.Header.Set("Metadata-Flavor", "Google")
	resp, err := m.client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	b, err := io.ReadAll(io.LimitReader(resp.Body, 8<<10))
	if err != nil || resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("metadata server: HTTP %d", resp.StatusCode)
	}
	// Google identity tokens live one hour; renew well before.
	m.value, m.expires = strings.TrimSpace(string(b)), time.Now().Add(45*time.Minute)
	return m.value, nil
}

type emailKey struct{}

func withEmail(ctx context.Context, email string) context.Context {
	return context.WithValue(ctx, emailKey{}, email)
}

func emailFrom(ctx context.Context) string {
	s, _ := ctx.Value(emailKey{}).(string)
	return s
}
