// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, setPersistence, inMemoryPersistence,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

const CONTACT = "info@fluxy.one";
const body = document.body;
const button = document.getElementById("signin");
const label = document.getElementById("signin-label");
const spinner = document.getElementById("spinner");
const notice = document.getElementById("notice");
const noticeText = document.getElementById("notice-text");
const denied = document.getElementById("denied");

const TEXT = {
  idle: "Sign in with Google",
  busy: "Signing in…",
  opening: "Opening Fluxy Support…",
  slow: "The first sign-in of the day can take up to a minute.",
  closed: "The sign-in window was closed. Try again when you are ready.",
  blocked: "Your browser blocked the sign-in window. Allow pop-ups for this site and try again.",
  network: "Network error. Check your connection and try again.",
  domain: "Sign-in does not work at this address. Open Fluxy Support from its own address.",
  tooMany: "Too many attempts. Wait a few minutes and try again.",
  disabled: `This Google account is blocked for sign-in. Write to ${CONTACT}.`,
  storage: "Your browser blocks what sign-in needs: pop-ups, cookies or storage for this site. Allow them or use another browser.",
  timeout: "Google did not answer in time. Try again.",
  expired: "Your sign-in expired. Try again.",
  badRequest: "Sign-in failed. Reload the page and try again.",
  failed: `Sign-in failed. Try again. If it keeps happening, write to ${CONTACT}.`,
  unavailable: `Sign-in is not available right now. Try again later or write to ${CONTACT}.`,
};

// Reasons the door sends people back here with (?e=…).
const RETURN = {
  "no-account": { text: `You are signed in with Google, but your account is not set up in Fluxy Support yet. Write to ${CONTACT}.`, kind: "error" },
  "app-unavailable": { text: `Fluxy Support did not open. Try again in a minute. If it keeps happening, write to ${CONTACT}.`, kind: "error" },
  "session-ended": { text: "Your session ended. Sign in again.", kind: "info" },
  "signed-out": { text: "You are signed out.", kind: "info" },
};

function show(text, kind) {
  noticeText.replaceChildren();
  const [before, after] = text.split(CONTACT);
  noticeText.append(before);
  if (after !== undefined) {
    const a = document.createElement("a");
    a.href = `mailto:${CONTACT}`;
    a.textContent = CONTACT;
    // The full stop stays on the same line as the address.
    const together = document.createElement("span");
    together.className = "nb";
    together.append(a, after.slice(0, 1));
    noticeText.append(together, after.slice(1));
  }
  noticeText.hidden = false;
  denied.hidden = true;
  notice.className = "notice" + (kind === "error" ? " error" : "");
  notice.hidden = false;
}

function showDenied() {
  noticeText.hidden = true;
  denied.hidden = false;
  notice.className = "notice error";
  notice.hidden = false;
}

function hide() {
  notice.hidden = true;
}

function busy(on, text) {
  button.disabled = on;
  button.setAttribute("aria-busy", on ? "true" : "false");
  label.textContent = text;
  spinner.hidden = !on;
}

function firebaseMessage(code) {
  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/user-cancelled":
      return TEXT.closed;
    case "auth/popup-blocked":
      return TEXT.blocked;
    case "auth/network-request-failed":
      return TEXT.network;
    case "auth/unauthorized-domain":
    case "auth/operation-not-allowed":
      return TEXT.domain;
    case "auth/too-many-requests":
    case "auth/quota-exceeded":
      return TEXT.tooMany;
    case "auth/user-disabled":
      return TEXT.disabled;
    case "auth/web-storage-unsupported":
    case "auth/operation-not-supported-in-this-environment":
      return TEXT.storage;
    case "auth/timeout":
      return TEXT.timeout;
    default:
      return TEXT.failed;
  }
}

const reason = new URLSearchParams(window.location.search).get("e");
if (reason && RETURN[reason]) {
  show(RETURN[reason].text, RETURN[reason].kind);
}
if (window.location.search) {
  history.replaceState(null, "", window.location.pathname);
}

let auth;
try {
  auth = getAuth(initializeApp({ apiKey: body.dataset.apiKey, authDomain: body.dataset.authDomain, projectId: body.dataset.projectId }));
  // The door keeps its own session; nothing of Firebase stays in this browser.
  await setPersistence(auth, inMemoryPersistence);
} catch (e) {
  auth = undefined;
}

if (!auth) {
  show(TEXT.unavailable, "error");
  button.disabled = true;
} else {
  button.addEventListener("click", async () => {
    hide();
    busy(true, TEXT.busy);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const result = await signInWithPopup(auth, provider);
      const idToken = await result.user.getIdToken();
      const res = await fetch("/__door/session", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Door": "1" },
        body: JSON.stringify({ idToken }),
      });
      await signOut(auth).catch(() => {});
      if (res.ok) {
        busy(true, TEXT.opening);
        setTimeout(() => show(TEXT.slow, "info"), 5000);
        // The new interface warns that it is a beta on first entry; clients are not the audience for that note.
        try { localStorage.setItem("beta-ui-disclaimer", "true"); } catch (_) {}
        window.location.assign("/auth/sso");
        return;
      }
      if (res.status === 403) showDenied();
      else if (res.status === 401) show(TEXT.expired, "error");
      else if (res.status === 400) show(TEXT.badRequest, "error");
      else if (res.status === 429) show(TEXT.tooMany, "error");
      else show(TEXT.failed, "error");
    } catch (e) {
      const message = e && e.code ? firebaseMessage(e.code) : (e instanceof TypeError ? TEXT.network : TEXT.failed);
      show(message, "error");
    }
    busy(false, TEXT.idle);
  });
}
