/* =========================================================
   Firebase 설정 파일
   ---------------------------------------------------------
   아래 값을 비워 두면 사이트는 자동으로 '데모 모드'(localStorage)로 동작합니다.
   Firebase 콘솔(https://console.firebase.google.com) → 프로젝트 설정(⚙)
   → 내 앱 → 웹 앱의 SDK 구성 값을 그대로 붙여넣으면
   바로 Firestore 실시간 동기화 + 관리자 Google 로그인이 켜집니다.

   (이 값들은 비밀번호가 아니며 공개되어도 괜찮은 '프로젝트 식별자'입니다.
    실제 보안은 firestore.rules 와 Authentication 이 담당합니다.)
   ========================================================= */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyAyX1-hkd6TEeR_7d0wJIrGZ_jlt38RMG8",
  authDomain: "dain-guide.firebaseapp.com",
  projectId: "dain-guide",
  storageBucket: "dain-guide.firebasestorage.app",
  messagingSenderId: "529301238429",
  appId: "1:529301238429:web:e45d6ad59f984d8ac25a74"
};

/* 관리자 이메일 — 이 Google 계정만 쪽지 숨김/삭제와 백업을 할 수 있어요.
   firestore.rules 의 adminEmail 과도 같은 값이어야 합니다. */
window.ADMIN_EMAIL = "rlaekdls0202@gmail.com";
