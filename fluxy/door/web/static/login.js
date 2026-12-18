// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, inMemoryPersistence, setPersistence } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

const cfg = document.body.dataset;
const auth = getAuth(initializeApp({ apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId }));
const button = document.getElementById("google");
const status = document.getElementById("status");

button.addEventListener("click", async () => {
  button.disabled = true;
  status.textContent = "Signing in…";
  try {
    // The door keeps its own session; nothing of Firebase stays in this browser.
    await setPersistence(auth, inMemoryPersistence);
    const result = await signInWithPopup(auth, new GoogleAuthProvider());
    const idToken = await result.user.getIdToken();
    const res = await fetch("/__door/session", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Door": "1" },
      body: JSON.stringify({ idToken }),
    });
    await signOut(auth);
    if (res.status === 403) {
      status.textContent = "This Google account has no access. If you are a Fluxy client, ask your contact at Fluxy to open it.";
    } else if (!res.ok) {
      status.textContent = "Sign-in failed. Try again.";
    } else {
      status.textContent = "Opening your cases. The first sign-in of the day can take up to a minute.";
      window.location.assign("/auth/sso");
      return;
    }
  } catch (e) {
    status.textContent = e && e.code === "auth/popup-closed-by-user" ? "" : "Sign-in failed. Try again.";
  }
  button.disabled = false;
});
