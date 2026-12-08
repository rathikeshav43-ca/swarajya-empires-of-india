/* Site configuration. The Firebase web config is public by design: security comes from
   firestore.rules and the server functions, not from hiding these values. */
window.CFG = {
  firebase: {
    apiKey: 'AIzaSyByC6YZ-Tx47i0q7Yh5_U4r2Y0iKLXD8ZU',
    authDomain: 'swarajya-empires.firebaseapp.com',
    projectId: 'swarajya-empires',
    storageBucket: 'swarajya-empires.firebasestorage.app',
    messagingSenderId: '788106268714',
    appId: '1:788106268714:web:0f6c2d42e6616a30f83353'
    /* measurementId left out on purpose: no Analytics in a game for children */
  },
  firebaseVersion: '12.15.0',
  /* accounts switch on only on these hosts; elsewhere (file://, previews) the game runs locally */
  hosts: ['rathikeshav43-ca.github.io', 'localhost', '127.0.0.1'],
  functionsRegion: 'asia-south1',
  price: 9, premiumDays: 365, currency: 'INR',
  /* fill in after AdSense approval, e.g. 'ca-pub-1234567890123456' */
  ads: { client: '', everySeasons: 6, test: true }
};
