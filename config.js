// Sirf itna hi code hona chahiye config file mein
const firebaseConfig = {
    apiKey: "AIzaSyBHZx0WsS4W3DLTStD6xfwVMsuGnbP24lA",
    authDomain: "thesilentsketch.firebaseapp.com",
    databaseURL: "https://thesilentsketch-default-rtdb.firebaseio.com",
    projectId: "thesilentsketch",
    storageBucket: "thesilentsketch.firebasestorage.app",
    messagingSenderId: "1:740125294981:web:c192b3b1bf163e699e84ec",
    appId: "1:740125294981:web:c192b3b1bf163e699e84ec"
};
firebase.initializeApp(firebaseConfig);
const db = firebase.database();
