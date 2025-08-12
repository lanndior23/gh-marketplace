// lib/firebase.ts
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDlmQZVQWmW9fpay1NOUqO2AH-PkK-Dzb4",
  authDomain: "gh-marketplace-7f49c.firebaseapp.com",
  projectId: "gh-marketplace-7f49c",
  storageBucket: "gh-marketplace-7f49c.firebasestorage.app",
  messagingSenderId: "1024040527893",
  appId: "1:1024040527893:web:869a705201e74b2d06061c",
  measurementId: "G-HP5LPQDW6M"
};


const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
