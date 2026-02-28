// --- GLOBAL VARIABLES ---
let allPosts = [];
let currentOpenPostId = null; 
let userTypingDraft = "";
let authorDp = "";
let isInitialLoad = true;
let currentPostLimit = 5; 
let postsListener = null;




// --- SEARCH & SORT VARIABLES ---
const sortModes = [
    { id: 'latest', icon: '🕒', title: 'Sort: Latest First' },
    { id: 'viewed', icon: '👁', title: 'Sort: Most Watched' },
    { id: 'liked', icon: '❤', title: 'Sort: Most Liked' }
];
let currentSortIndex = 0;
let currentSortMode = 'latest';
let userSearchQuery = "";


let currentCategory = 'all';

// 🏷️ Category Filter Logic
window.setCategory = function(cat) {
    currentCategory = cat;
    
    // Buttons ka color change karna (Active vs Inactive)
    document.querySelectorAll('.cat-btn').forEach(btn => {
        if(btn.id === 'cat-' + cat) {
            btn.className = "cat-btn px-5 py-2 rounded-full text-[10px] uppercase tracking-widest font-bold transition-all bg-zinc-200 text-black border border-zinc-200";
        } else {
            btn.className = "cat-btn px-5 py-2 rounded-full text-[10px] uppercase tracking-widest font-bold transition-all bg-transparent text-zinc-500 border border-zinc-800 hover:text-white";
        }
    });
    
    // Grid wapas draw karo
    renderGrid();
}


// 🎛️ Smart Sort Icon Toggle Logic
window.toggleSortMode = function() {
    // Index ko aage badao (0 se 1, 1 se 2, 2 se wapas 0)
    currentSortIndex = (currentSortIndex + 1) % sortModes.length;
    currentSortMode = sortModes[currentSortIndex].id;
    
    // Button ka icon aur title update karo
    const btn = document.getElementById('sortBtn');
    btn.innerHTML = sortModes[currentSortIndex].icon;
    btn.title = sortModes[currentSortIndex].title;
    
    // Grid wapas draw karo naye sort ke hisaab se
    renderGrid();
}

// 🔍 Live Search Logic
window.runUserSearch = function(val) {
    userSearchQuery = val.toLowerCase();
    renderGrid();
}



// UNIQUE DEVICE ID (Ek Phone = Ek Like)
let myDeviceId = localStorage.getItem('sketchDeviceId');
if(!myDeviceId) {
    myDeviceId = 'device_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('sketchDeviceId', myDeviceId);
}

// Dropdown change hone par chalega
window.changeSort = function(mode) {
    currentSortMode = mode;
    renderGrid();
}


// --- UI FUNCTIONS ---
function toggleSidebar() {
    const s = document.getElementById('sidebar');
    const o = document.getElementById('overlay');
    const isActive = s.classList.toggle('active');
    o.style.display = isActive ? 'block' : 'none';
}

// --- DATABASE FETCHING ---
function loadCloudData() {
    const postsRef = db.ref('posts');
    if (postsListener) postsRef.off('value', postsListener);

    postsListener = postsRef.limitToLast(currentPostLimit).on('value', (snap) => {
        const data = snap.val();
        allPosts = data ? Object.entries(data).map(([id, val]) => ({ id, ...val })) : [];
        allPosts = allPosts.filter(post => !post.isHidden);
        allPosts.reverse();
        
        renderGrid();

        if (isInitialLoad) {
            const urlParams = new URLSearchParams(window.location.search);
            const sharedPostId = urlParams.get('post');
            if (sharedPostId) openPostById(sharedPostId);
            isInitialLoad = false;
        }

        if(currentOpenPostId) openPostById(currentOpenPostId);
    });

    // Sidebar Author Images wala code wahi rahega
    db.ref('aboutUs/images').on('value', (snap) => {
        const imgs = snap.val() || [];
        authorDp = imgs[0] || "";
        document.getElementById('aboutImages').innerHTML = imgs.slice(0, 3).map(img => `
            <img src="${img}" class="h-10 w-10 object-cover rounded-sm border border-zinc-800">
        `).join('');
    });
}

// Load More Button Function
window.loadMoreUserPosts = function() {
    currentPostLimit += 12;
    loadCloudData();
}

// --- RENDER GRID ---
// --- RENDER GRID ---
function renderGrid() {
    const grid = document.getElementById('mainGrid');
    const titles = document.getElementById('sidebarTitles');
    
    if (allPosts.length === 0) {
        grid.innerHTML = '<p class="col-span-full text-center text-zinc-800 py-20 italic">No imaginations published yet.</p>';
        titles.innerHTML = "";
        return;
    }

    // --- SMART SORTING LOGIC ---
    let displayPosts = [...allPosts]; // Original data ko safe rakhne ke liye copy banai
    // 1. Live Search Filter Apply Karna
    if (userSearchQuery.trim() !== "") {
        displayPosts = displayPosts.filter(p => p.title.toLowerCase().includes(userSearchQuery));
    }
    
        // 2. Category Filter Apply Karna
    if (currentCategory !== 'all') {
        // Agar kisi purani post me category nahi hai, toh default 'sketch' maan lenge
        displayPosts = displayPosts.filter(p => (p.category || 'sketch') === currentCategory);
    }


    // Check karte hain ki currentSortMode kya hai
    if (typeof currentSortMode !== 'undefined') {
        if (currentSortMode === 'viewed') {
            displayPosts.sort((a, b) => (b.views || 0) - (a.views || 0));
        } else if (currentSortMode === 'liked') {
            displayPosts.sort((a, b) => {
                let aLikes = a.postLikes ? Object.keys(a.postLikes).length : 0;
                let bLikes = b.postLikes ? Object.keys(b.postLikes).length : 0;
                return bLikes - aLikes;
            });
        } else {
            // Latest (Timestamp ke hisaab se)
            displayPosts.sort((a, b) => b.timestamp - a.timestamp);
        }
    }

    // Grid generate karna (displayPosts use karke)
    // Grid generate karna (Animations ke sath)
        grid.innerHTML = displayPosts.map((p, index) => {
        const postLikesData = p.postLikes || {};
        const pLikesCount = Object.keys(postLikesData).length;
        const isPLiked = !!postLikesData[myDeviceId];
        const heartColor = isPLiked ? "text-red-500" : "text-zinc-600";
        const delay = index * 500;

        // Image ya 3D ke liye alag se variable
        let mediaHTML = "";
        if (p.category === '3d') {
            mediaHTML = '<div class="w-full h-full flex flex-col items-center justify-center bg-zinc-800 text-zinc-500 transform transition-transform duration-700 ease-out group-hover:scale-110"><span class="text-5xl mb-3">🧊</span><span class="text-[10px] tracking-[0.2em] uppercase font-bold text-zinc-400">Interactive 3D</span></div>';
        } else {
            let imgUrl = (p.image && p.image.includes('cloudinary')) ? p.image.replace('/upload/', '/upload/w_800,q_auto,f_auto/') : p.image;
            mediaHTML = '<img src="' + imgUrl + '" loading="lazy" class="w-full h-full object-cover transform transition-transform duration-700 ease-out group-hover:scale-110">';
        }

        // Pura HTML normal string addition se
        return '<div class="group cursor-pointer fade-up-card" style="animation-delay: ' + delay + 'ms" onclick="openPostById(\'' + p.id + '\')">' +
            '<div class="overflow-hidden bg-zinc-900 aspect-[3/4] rounded-sm relative">' +
                mediaHTML +
                '<div class="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-500"></div>' +
            '</div>' +
            '<div class="mt-4 flex justify-between items-center pr-2">' +
                '<h4 class="text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-400 group-hover:text-white transition-colors font-sans truncate">' + p.title + '</h4>' +
                '<button onclick="likePost(\'' + p.id + '\')" class="' + heartColor + ' hover:text-red-400 transition-colors text-sm flex items-center gap-1 z-10 relative">' +
                    '❤ <span class="text-[10px] text-zinc-500 font-sans">' + (pLikesCount > 0 ? pLikesCount : '') + '</span>' +
                '</button>' +
            '</div>' +
        '</div>';
    }).join('');


    // Sidebar generate karna (Ye wahi line hai jisme tumhe confusion thi)
    titles.innerHTML = displayPosts.map(p => `
        <li class="cursor-pointer hover:text-white transition-colors pb-2 border-b border-zinc-800/20" onclick="openPostById('${p.id}'); toggleSidebar()">${p.title}</li>
    `).join('');
}

// --- OPEN POST MODAL ---
function openPostById(postId) {
    if (currentOpenPostId !== postId) {
        let viewedPosts = JSON.parse(sessionStorage.getItem('viewedPosts') || '[]');
        if (!viewedPosts.includes(postId)) {
            db.ref(`posts/${postId}/views`).transaction((currentViews) => {
                return (currentViews || 0) + 1;
            });
            viewedPosts.push(postId);
            sessionStorage.setItem('viewedPosts', JSON.stringify(viewedPosts));
        }
    }
let currentPostLimit = 12; 
let postsListener = null;

    currentOpenPostId = postId;
    const p = allPosts.find(post => post.id === postId);
    if(!p) return;



    // --- CLEAN COMMENT READER ---
    let commentsList = [];
    if (typeof p.comments === 'object' && p.comments !== null && !Array.isArray(p.comments)) {
        commentsList = Object.entries(p.comments).map(([id, val]) => ({
            id: id,
            text: val ? val.text || "" : "",
            likes: val ? val.likes || {} : {}
        })).filter(c => c.text.trim() !== "");
    }


    const existingInput = document.getElementById('commentInput');
    if(existingInput) userTypingDraft = existingInput.value;

    let commentsHTML = "";
    if (commentsList.length > 0) {
        commentsHTML = commentsList.map((c) => {
            let lCount = typeof c.likes === 'object' ? Object.keys(c.likes).length : 0;
            let isLiked = !!c.likes[myDeviceId]; 

            let commentContent = "";
            let safeText = String(c.text); // Crash-proof line

            if (safeText.includes('➔ [Author]:')) {
                let cleanText = safeText.replace('➔ [Author]:', '').trim();
                commentContent = '<div class="mt-2 flex items-start gap-3 bg-zinc-900/50 p-3 rounded border border-zinc-800/50 w-full"><img src="' + authorDp + '" class="w-6 h-6 rounded-sm object-cover border border-zinc-700 mt-1"><div class="flex-1"><span class="text-[9px] uppercase tracking-widest text-zinc-500 block mb-1 font-sans">Author Reply</span><span class="text-sm font-sans text-zinc-300 whitespace-pre-line">' + cleanText + '</span></div></div>';
            } else {
                commentContent = '<p class="text-sm font-sans flex-1 text-zinc-400 whitespace-pre-line">' + safeText + '</p>';
            }

            let likeColor = isLiked ? "text-red-500" : "text-zinc-600";
            
            return '<div class="flex justify-between items-start border-l border-zinc-800 pl-4">' + 
                        commentContent + 
                        '<div class="flex flex-col items-center ml-4">' + 
'<button onclick="likeComment(\'' + p.id + '\', \'' + c.id + '\')" class="' + likeColor + ' hover:text-red-400 text-lg transition-colors">❤</button>' + 
                            '<span class="text-[10px] text-zinc-800 mt-1 font-sans">' + lCount + '</span>' + 
                        '</div>' + 
                    '</div>';
        }).join('');
    } else {
        commentsHTML = '<p class="text-xs opacity-20 italic">No thoughts shared yet.</p>';
    }





    let safeTitle = p.title.replace(/'/g, "\\'");

    // Modal ke liye post likes calculate karo
    const postLikesData = p.postLikes || {};
    const pLikesCount = Object.keys(postLikesData).length;
    const isPLiked = !!postLikesData[myDeviceId];
    const mainHeartColor = isPLiked ? "text-red-500" : "text-zinc-600";

    // --- MEDIA RENDER CHECK (Image vs 3D) ---
    let mediaHTML = "";
    if (p.category === '3d') {
        mediaHTML = `<model-viewer src="${p.image}" auto-rotate camera-controls style="width: 100%; height: 60vh; background-color: #0a0a0a; border: 1px solid #27272a; border-radius: 4px; outline: none;"></model-viewer>`;
    } else {
        mediaHTML = `<img src="${(p.image && p.image.includes('cloudinary')) ? p.image.replace('/upload/', '/upload/w_800,q_auto,f_auto/') : p.image}" onclick="openLightbox('${p.image}', event)" class="w-full object-cover cursor-pointer transition-opacity hover:opacity-80" title="Click to view full screen">`;
    }


    document.getElementById('modalContent').innerHTML = `
        <h2 class="text-3xl font-light mb-8 text-center tracking-widest uppercase">${p.title}</h2>
        
        ${mediaHTML}

        <div class="text-lg leading-relaxed text-zinc-300 font-light mt-8 mb-16 text-center whitespace-pre-line formatted-content">
            ${p.text}
        </div>
        
        <div class="flex justify-center items-center gap-6 mb-10">
            <button onclick="likePost('${p.id}')" class="${mainHeartColor} hover:text-red-400 transition-all transform hover:scale-110 flex items-center gap-2 text-2xl">
                ❤ <span class="text-sm font-sans text-zinc-400">${pLikesCount > 0 ? pLikesCount : '0'}</span>
            </button>
            <button onclick="sharePost('${p.id}', '${safeTitle}')" class="text-[10px] tracking-widest text-zinc-400 uppercase font-sans hover:text-white transition-colors border border-zinc-800 px-6 py-2 rounded-full flex items-center gap-2">
                ➦ Share
            </button>
        </div>

        <div class="mt-20 border-t border-zinc-800 pt-10">
            <h3 class="text-[10px] tracking-widest text-zinc-500 uppercase mb-8 font-sans">Discussions</h3>
            <div id="commentsList" class="comments-container space-y-6 mb-10">
                ${commentsHTML}
            </div>
            
            <div class="flex gap-4 mt-10 border-t border-zinc-800/50 pt-6">
                <input type="text" id="commentInput" placeholder="Share your perspective..." class="comment-input text-sm py-2 text-zinc-300 font-sans" value="${userTypingDraft}" oninput="userTypingDraft = this.value">
                <button onclick="addComment('${p.id}')" class="text-[10px] uppercase tracking-widest text-zinc-400 hover:text-white font-sans transition-colors">Send</button>
            </div>
        </div>
    `;








    document.getElementById('modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

// --- COMMENT ACTIONS ---
// --- NEW ADVANCED COMMENT LIKE ---
window.likeComment = async function(postId, commentId) {
    let likeRefPath = `posts/${postId}/comments/${commentId}/likes`;
    const likeRef = db.ref(likeRefPath);
    const snap = await likeRef.once('value');
    let data = snap.val() || {};

    if (data[myDeviceId]) {
        delete data[myDeviceId]; 
    } else {
        data[myDeviceId] = true; 
    }
    await likeRef.set(data);
}


// --- NEW ADVANCED COMMENT ADD ---
window.addComment = async function(postId) {
    const val = document.getElementById('commentInput').value;
    if(!val.trim()) return;
    
    const safeVal = val.replace(/➔ \[Author\]:/gi, "[Fake Tag Removed]:");
    
    const newCommentRef = db.ref(`posts/${postId}/comments`).push(); 
    
    await newCommentRef.set({
        text: safeVal,
        timestamp: firebase.database.ServerValue.TIMESTAMP,
        likes: {}
    });
    
    // UI clean karna
    userTypingDraft = ""; 
    document.getElementById('commentInput').value = "";
    
    // --- EMAIL NOTIFICATION LOGIC ---
    // Pata karte hain kis post par comment aaya hai
    const p = allPosts.find(post => post.id === postId);
    const postTitle = p ? p.title : "Unknown Sketch";

    // EmailJS ko data bhejna
    emailjs.send("service_uc2b52m", "template_3vbdfyr", {
        to_name: "Najim", // Tumhara naam
        post_title: postTitle,
        comment_text: safeVal,
        post_link: window.location.origin + window.location.pathname + '?post=' + postId
    }).then(function(response) {
       console.log('Email sent!', response.status, response.text);
    }, function(error) {
       console.log('Email failed...', error);
    });
}

// --- MODAL CLOSE ---
function closeModal() {
    currentOpenPostId = null;
    userTypingDraft = "";
    document.getElementById('modal').classList.add('hidden');
    document.body.style.overflow = 'auto';

    const cleanUrl = window.location.origin + window.location.pathname;
    window.history.pushState({}, document.title, cleanUrl);
}

// --- NATIVE SHARE API ---
window.sharePost = async function(postId, title) {
    const shareUrl = window.location.origin + window.location.pathname + '?post=' + postId;
    if (navigator.share) {
        try {
            await navigator.share({
                title: title,
                text: 'Check out this sketch on The Silent Sketch!',
                url: shareUrl 
            });
        } catch (err) {
            console.log('Share cancel ho gaya ya error aaya', err);
        }
    } else {
        alert('Tumhara browser direct share support nahi karta. Ye link copy kar lo: ' + shareUrl);
    }
}
// --- POST LIKE SYSTEM (MAIN POST) ---
window.likePost = async function(postId) {
    // Agar hum grid se like kar rahe hain, toh post open hone se roko
    if(window.event) window.event.stopPropagation();

    const postLikeRef = db.ref(`posts/${postId}/postLikes`);
    const snap = await postLikeRef.once('value');
    let data = snap.val() || {};

    // Toggle logic: Like hai toh hatao, nahi hai toh lagao
    if (data[myDeviceId]) {
        delete data[myDeviceId]; 
    } else {
        data[myDeviceId] = true; 
    }
    
    await postLikeRef.set(data);
}



// --- 🔍 FULL-SCREEN LIGHTBOX LOGIC ---
window.openLightbox = function(imgSrc, event) {
    if(event) event.stopPropagation(); // Ye post ko open hone se rokega aur sirf photo bada karega
    
    const lightbox = document.getElementById('imageLightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    
    // Agar image Cloudinary ki hai, toh best Quality (Original) load karenge
    let highResImg = imgSrc;
    if(imgSrc.includes('cloudinary') && imgSrc.includes('/upload/')) {
        // Choti image ki jagah original high-res image ka URL banayenge
        highResImg = imgSrc.replace(/w_\d+,q_auto,f_auto\//, '');
    }
    
    lightboxImg.src = highResImg;
    lightbox.classList.remove('hidden');
    
    // Smooth Fade-in aur Pop-out Animation
    setTimeout(() => {
        lightbox.classList.remove('opacity-0');
        lightboxImg.classList.remove('scale-90');
        lightboxImg.classList.add('scale-100');
    }, 10);
};

window.closeLightbox = function() {
    const lightbox = document.getElementById('imageLightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    
    // Fade out animation
    lightbox.classList.add('opacity-0');
    lightboxImg.classList.remove('scale-100');
    lightboxImg.classList.add('scale-90');
    
    // Animation khatam hone ke baad hide kar do
    setTimeout(() => {
        lightbox.classList.add('hidden');
        lightboxImg.src = "";
    }, 300);
};


// Start Application
loadCloudData();
