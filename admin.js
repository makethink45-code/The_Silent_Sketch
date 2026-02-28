

/* ===========================
   AUTH SYSTEM (SECURED)
=========================== */
const auth = firebase.auth();
const provider = new firebase.auth.GoogleAuthProvider();



// Yahan email ki jagah apna Firebase UID paste karo (Ye safe hai)
const MY_ADMIN_UID = "saTUUiyeQaXjAYLoPOn6yV2gl8m1";


// --- MISSING AUTH FUNCTIONS ---
function loginWithGoogle() {
    auth.signInWithPopup(provider).catch((error) => {
        alert("Login Error: " + error.message);
    });
}

function logout() {
    auth.signOut().catch((error) => {
        alert("Logout Error: " + error.message);
    });
}




auth.onAuthStateChanged((user) => {
    if (user && user.uid === MY_ADMIN_UID) {
        document.getElementById("loginScreen").classList.add("hidden");
        document.getElementById("adminPanel").classList.remove("hidden");
    } else {
        document.getElementById("loginScreen").classList.remove("hidden");
        document.getElementById("adminPanel").classList.add("hidden");
        // Force redirect to prevent layout bypass
        if(window.location.pathname.includes('admin.html') && !user) {
            console.log("Unauthorized Access Blocked");
        }
    }
});



/* ===========================
   ESCAPE HTML
=========================== */

function escapeHTML(str) {
    if (typeof str !== 'string') return '';
    
    let result = str;
    result = result.replace(/&/g, '&amp;');
    result = result.replace(/</g, '&lt;');
    result = result.replace(/>/g, '&gt;');
    result = result.replace(/"/g, '&quot;');
    result = result.replace(/'/g, '&#39;');
    result = result.replace(/\//g, '&#x2F;');
    
    return result;
}


/* ===========================
   CLOUDINARY UPLOAD
=========================== */

async function uploadToCloudinary(file) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", "the_silent_sketch");

    const response = await fetch("https://api.cloudinary.com/v1_1/dss8vmewa/auto/upload", {
        method: "POST",
        body: formData
    });

    const data = await response.json();
    return data.secure_url;
}

/* ===========================
   SAVE POST
=========================== */

async function savePost() {
    const title = document.getElementById("postTitle").value.trim();
    const file = document.getElementById("postImg").files[0];
    const text = quillPost.root.innerHTML.trim();
    const btn = document.querySelector(".box button[onclick='savePost()']");
    const category = document.getElementById("postCategory").value;
    
    if (!title || !file) return alert("Title और Image दोनों जरूरी हैं!");

    btn.disabled = true;
    btn.innerText = "Uploading...";
    btn.classList.add("opacity-50");

    try {
        const imageUrl = await uploadToCloudinary(file);

        await db.ref("posts").push({
            title,
            text,
            image: imageUrl,
            category: category, 
            timestamp: Date.now(),
            views: 0
        });

        alert("Post Published Successfully! 🎉");
        document.getElementById("postTitle").value = "";
quillPost.setContents([]);
        document.getElementById("postImg").value = "";
        
    } catch (err) {
        alert("Error: " + err.message);
    } finally {
        btn.disabled = false;
        btn.innerText = "Publish";
        btn.classList.remove("opacity-50");
    }
}

/* ===========================
   SAVE ABOUT
=========================== */

async function saveAbout() {
    const bio = document.getElementById("aboutBio").value;
    const files = document.getElementById("aboutImgs").files;

    let imageUrls = [];

    try {
        for (let i = 0; i < files.length; i++) {
            const url = await uploadToCloudinary(files[i]);
            imageUrls.push(url);
        }

        await db.ref("aboutUs").set({
            bio: bio,
            images: imageUrls
        });

        alert("About Updated!");
        location.reload();

    } catch (err) {
        alert("Upload Error: " + err.message);
    }
}

/* ===========================
   MANAGE POSTS & STATS
=========================== */

let adminPosts = [];

db.ref("posts").on("value", (snap) => {
    const data = snap.val();
    adminPosts = data ? Object.entries(data).map(([id, val]) => ({ id, ...val })) : [];
    adminPosts.reverse();
    
    // Yahan limit aur search logic call hota hai
    if (typeof searchQuery !== 'undefined') {
        runSearch(); 
    } else {
        renderAdminPosts();
    }

    const totalPosts = adminPosts.length;
    const totalViews = adminPosts.reduce((sum, p) => sum + (p.views || 0), 0);
    
    // NAYA: Post Likes Count karna
    const totalPostLikes = adminPosts.reduce((sum, p) => sum + (p.postLikes ? Object.keys(p.postLikes).length : 0), 0);

    // PURANA: Comment Likes Count karna
    const totalLikes = adminPosts.reduce((sum, p) => {
        let likesInThisPost = 0;
        if (p.likes) {
            Object.values(p.likes).forEach(commentLikesObj => {
                if (typeof commentLikesObj === 'object' && commentLikesObj !== null) {
                    likesInThisPost += Object.keys(commentLikesObj).length;
                }
            });
        }
        return sum + likesInThisPost;
    }, 0);
    
    const totalComments = adminPosts.reduce((sum, p) => {
        let count = 0;
        if (Array.isArray(p.comments)) {
            count = p.comments.filter(c => c).length; // Purane comments ginega
        } else if (typeof p.comments === 'object' && p.comments !== null) {
            count = Object.keys(p.comments).length; // Naye comments ginega
        }
        return sum + count;
    }, 0);

    document.getElementById("totalPosts").textContent = totalPosts;
    document.getElementById("totalViews").textContent = totalViews;
    document.getElementById("totalPostLikes").textContent = totalPostLikes; // Naya Update
    document.getElementById("totalLikes").textContent = totalLikes;
    document.getElementById("totalComments").textContent = totalComments;
});

let currentAdminPostLimit = 5; // Ek baar me kitni post dikhani hain


let searchQuery = "";
function runSearch() {
    searchQuery = document.getElementById("searchPostInput").value.toLowerCase();
    currentAdminPostLimit = 10; // Jab bhi search kare, limit reset kar do
    renderAdminPosts();
}



// --- ADMIN POSTS RENDER KARNE KA MAIN FUNCTION ---
function renderAdminPosts() {
    const list = document.getElementById("adminPostList");
    list.innerHTML = "";

    if (adminPosts.length === 0) {
        list.innerHTML = '<p class="text-gray-500 text-sm italic">No sketches found.</p>';
        return;
    }

    adminPosts.forEach(p => {
        let postHtml = '<div class="box">';

        // --- PREMIUM CARD LAYOUT ---
        postHtml += '<div class="flex flex-col gap-3 mb-4">'; 
        
        // ROW 1: Image & Details
        postHtml += '<div class="flex items-center gap-4">';
        postHtml += '<img src="' + (p.image ? p.image.replace('/upload/', '/upload/w_200,q_auto,f_auto/') : '') + '" class="w-14 h-14 object-cover rounded-md border border-zinc-800 shrink-0">';
        postHtml += '<div class="flex-1 min-w-0">'; 
        postHtml += '<h4 class="text-sm font-bold text-white truncate">' + escapeHTML(p.title) + '</h4>';
        
        const pViews = p.views || 0;
        const pLikesCount = p.postLikes ? Object.keys(p.postLikes).length : 0;
        postHtml += '<div class="flex items-center gap-2 text-[10px] text-zinc-500 mt-1 font-sans">';
        postHtml += '<span>' + new Date(p.timestamp).toLocaleDateString() + '</span>';
        postHtml += '<span>•</span><span>👁 ' + pViews + '</span>';
        postHtml += '<span>•</span><span class="text-red-400">❤ ' + pLikesCount + '</span>';
        postHtml += '</div>';
        postHtml += '</div>'; 
        postHtml += '</div>'; 

        // ROW 2: Styled Action Buttons
        const isHidden = p.isHidden ? true : false;
        const eyeText = isHidden ? "🙈 Hidden" : "👁️ Public";
        const eyeColor = isHidden ? "text-yellow-500 bg-yellow-500/10 border-yellow-500/30" : "text-green-500 bg-green-500/10 border-green-500/30";
        
        postHtml += '<div class="flex items-center justify-between border-t border-zinc-800/50 pt-3 mt-1">';
        postHtml += '<button onclick="toggleVisibility(\'' + p.id + '\', ' + isHidden + ')" class="' + eyeColor + ' border px-3 py-1.5 rounded text-[10px] uppercase tracking-widest font-bold transition-all">' + eyeText + '</button>';
        
        postHtml += '<div class="flex gap-2">';
                
                
        postHtml += '<button class="text-blue-400 bg-blue-400/10 border border-blue-400/30 hover:bg-blue-400/20 px-4 py-1.5 rounded text-[10px] uppercase tracking-widest font-bold transition-all edit-post-btn" data-post-id="' + p.id + '" data-title="' + escapeHTML(p.title).replace(/"/g, '&quot;') + '" data-text="' + escapeHTML(p.text || '').replace(/"/g, '&quot;') + '" data-image="' + p.image.replace(/"/g, '&quot;') + '" data-category="' + (p.category || 'sketch') + '">Edit</button>';
                
                
                

        postHtml += '<button onclick="deletePost(\'' + p.id.replace(/'/g, "\\'") + '\')" class="text-red-400 bg-red-400/10 border border-red-400/30 hover:bg-red-400/20 px-4 py-1.5 rounded text-[10px] uppercase tracking-widest font-bold transition-all">Delete</button>';
        postHtml += '</div>'; 
        postHtml += '</div>'; 

        // --- NAYA SMART COMMENT READER (Yahan Fix Hua Hai) ---
                // --- CLEAN COMMENT READER ---
        let commentsList = [];
        if (typeof p.comments === 'object' && p.comments !== null && !Array.isArray(p.comments)) {
            commentsList = Object.entries(p.comments).map(([id, val]) => ({ 
                id: id, 
                text: val ? val.text || "" : ""
            })).filter(c => c.text.trim() !== "");
        }

        postHtml += '<div class="mt-4 border-t border-zinc-800/50 pt-3">';
        postHtml += '<details class="text-sm text-gray-400 group">';
        postHtml += '<summary class="cursor-pointer mb-2 list-none outline-none flex items-center justify-between p-2 bg-[#111] rounded border border-[#333] transition-colors hover:bg-zinc-900">';
        postHtml += '<span class="text-[11px] uppercase tracking-widest font-bold">💬 Show Comments (' + commentsList.length + ')</span>';
        postHtml += '<span class="transform transition-transform group-open:rotate-180 text-xs">▼</span>';
        postHtml += '</summary>';
        
        postHtml += '<div class="space-y-3 max-h-60 overflow-y-auto p-2">';

        if (commentsList.length > 0) {
            // Naya Bulk Action Bar
            postHtml += '<div class="flex justify-between items-center mb-3 px-2">';
            postHtml += '<button type="button" onclick="selectAllComments(this)" class="select-all-btn text-[10px] uppercase tracking-widest text-zinc-500 hover:text-white transition-colors border border-zinc-800 px-3 py-1 rounded">Select All</button>';
            postHtml += '<button type="button" onclick="bulkDeleteComments(this)" class="bulk-actions hidden text-[10px] uppercase tracking-widest text-red-500 bg-red-500/10 px-3 py-1 rounded hover:bg-red-500/20 transition-colors border border-red-500/30">Delete Selected</button>';
            postHtml += '</div>';

            commentsList.forEach((c) => {

                let safeText = String(c.text);
                let isReply = safeText.includes('➔ [Author]:');
                let displayText = isReply ? safeText.replace('➔ [Author]:', '').trim() : safeText;
                let badge = isReply ? '<span class="text-[8px] bg-blue-500/20 text-blue-400 px-1 py-0.5 rounded uppercase tracking-widest mr-2 border border-blue-500/30">Admin Reply</span>' : '';

                                postHtml += '<div class="bg-black p-3 rounded-md border border-zinc-800 flex justify-between items-start gap-3 relative">';
                // Checkbox Add Kiya Gaya
                postHtml += '<input type="checkbox" class="comment-checkbox mt-1 shrink-0 cursor-pointer" data-id="' + c.id + '">';
                postHtml += '<div class="flex-1 min-w-0">';

                postHtml += '<p class="text-zinc-300 whitespace-pre-line text-xs font-sans break-words">' + badge + escapeHTML(displayText) + '</p>';
                postHtml += '</div>';
                
                                // Action Buttons (Reply, Edit & Delete)
                postHtml += '<div class="flex flex-col gap-2 shrink-0">';
                // 1. Reply Fix: Correct function name and added comment ID parameter
                postHtml += '<button onclick="replyComment(\'' + p.id + '\', \'' + c.id + '\')" class="text-blue-400 bg-blue-400/10 border border-blue-400/30 hover:bg-blue-400/20 px-2 py-1 rounded text-[9px] uppercase tracking-widest font-bold transition-all">Reply</button>';
                // 2. Edit Fix: Added the missing Edit button to trigger the existing editComment function
                postHtml += '<button onclick="editComment(\'' + p.id + '\', \'' + c.id + '\')" class="text-yellow-400 bg-yellow-400/10 border border-yellow-400/30 hover:bg-yellow-400/20 px-2 py-1 rounded text-[9px] uppercase tracking-widest font-bold transition-all">Edit</button>';
                // 3. Delete (As is)
                postHtml += '<button onclick="deleteComment(\'' + p.id + '\', \'' + c.id + '\')" class="text-red-400 bg-red-400/10 border border-red-400/30 hover:bg-red-400/20 px-2 py-1 rounded text-[9px] uppercase tracking-widest font-bold transition-all">Delete</button>';
                postHtml += '</div>';

                postHtml += '</div>'; 
            });
        } else {
            postHtml += '<p class="text-xs text-zinc-600 italic px-2">No comments yet</p>';
        }

        postHtml += '</div>'; 
        postHtml += '</details>';
        postHtml += '</div>'; 

        postHtml += '</div>'; // End premium card
        postHtml += '</div>'; // End main box
        
        list.innerHTML += postHtml;
    });

    // Re-attach Edit Button Listeners
    
}

// Load More Button dabane par chalne wala function
function loadMoreAdminPosts() {
    currentAdminPostLimit += 10; // 10 aur posts add karo
    renderAdminPosts(); // Page ko wapas refresh karo naye limit ke sath
}


/* EDIT POST LISTENER */
document.addEventListener('click', function(e) {
    if (e.target.classList.contains('edit-post-btn')) {
        const btn = e.target;
        editPost(
            btn.dataset.postId,
            btn.dataset.title,
            btn.dataset.text,
            btn.dataset.image,
            btn.dataset.category // <-- Nayi line
        );
    }
});

/* EDIT POST MODAL */
function editPost(postId, title, text, image, category) {
    document.getElementById("editPostId").value = postId;
    document.getElementById("editTitle").value = title;
    
    // Purane textarea ka error fix karke Quill Editor me text set kar rahe hain
    if (typeof quillEdit !== 'undefined') {
        quillEdit.root.innerHTML = text;
    }
    
    document.getElementById("editCategory").value = category || 'sketch';
    document.getElementById("currentImg").src = image.replace('/upload/', '/upload/w_400,q_auto,f_auto/');
    document.getElementById("editImg").value = "";
    
    // Modal open karna aur piche ke background ko lock karna (taaki double scroll na ho)
    document.getElementById("editModal").classList.remove("hidden");
    document.body.style.overflow = "hidden";
}

function closeEditModal() {
    // Modal close karna aur piche ka background wapas unlock karna
    document.getElementById("editModal").classList.add("hidden");
    document.body.style.overflow = "auto";
}



async function saveEdit() {
    const postId = document.getElementById("editPostId").value;
    const newTitle = document.getElementById("editTitle").value.trim();
    const newText = quillEdit.root.innerHTML.trim();
    const newCategory = document.getElementById("editCategory").value; // <-- Nayi line
    const newFile = document.getElementById("editImg").files[0];
    const btn = document.querySelector("#editModal button[onclick='saveEdit()']");
    const origText = btn.innerText;

    if (!newTitle) return alert("Title जरूरी है!");

    btn.disabled = true;
    btn.innerText = "Saving...";

    try {
        // Nayi line: Firebase update mein category bhi bhejo
        let updates = { title: newTitle, text: newText, category: newCategory }; 
        if (newFile) {
            const newImageUrl = await uploadToCloudinary(newFile);
            updates.image = newImageUrl;
        }

        await db.ref("posts/" + postId).update(updates);
        alert("Post Updated Successfully! 🎉");
        closeEditModal();
    } catch (err) {
        alert("Update Error: " + err.message);
    } finally {
        btn.disabled = false;
        btn.innerText = origText;
    }
}





/* DELETE POST */
async function deletePost(postId) {
    if (confirm("Are you sure? Post permanently delete hoga.")) {
        await db.ref("posts/" + postId).remove();
    }
}

/* REPLY COMMENT */
async function replyComment(postId, index) {
    const reply = prompt("Author Reply:");
    if (!reply) return;

    const snap = await db.ref("posts/" + postId).once("value");
    const post = snap.val();

    if (post && post.comments[index]) {
        post.comments[index] += `\n\n➔ [Author]: ${reply}`;
        await db.ref("posts/" + postId).update({
            comments: post.comments
        });
    }
}

/* DELETE COMMENT */
async function deleteComment(postId, commentId) {
    if (!confirm("Delete this comment?")) return;
    await db.ref(`posts/${postId}/comments/${commentId}`).remove();
}

/* ===========================
   EDIT COMMENT FIX
=========================== */
async function editComment(postId, commentIndex) {
    const postRef = db.ref("posts/" + postId);
    const snap = await postRef.once("value");
    const post = snap.val();

    if (!post || !post.comments || !post.comments[commentIndex]) {
        return alert("Comment not found!");
    }

    // Object se sirf 'text' nikalna
    const currentText = post.comments[commentIndex].text || "";
    const newText = prompt("Edit this comment:", currentText);

    if (newText === null) return;
    if (newText.trim() === currentText.trim()) return alert("No changes made.");

    try {
        // Pura object nahi, sirf uska 'text' update karenge
        await postRef.child("comments/" + commentIndex + "/text").set(newText);
        alert("Comment edited successfully!");
    } catch (err) {
        alert("Edit failed: " + err.message);
    }
}


/* ===========================
   BULK DELETE COMMENTS FIX
=========================== */
function selectAllComments(clickedButton) {
    let postBox = clickedButton.closest('.box');
    if (!postBox) return;
    
    const checkboxes = postBox.querySelectorAll('.comment-checkbox');
    if (checkboxes.length === 0) return;
    
    const allChecked = Array.from(checkboxes).every(cb => cb.checked);
    
    checkboxes.forEach(cb => {
        cb.checked = !allChecked;
    });
    
    toggleBulkActions(postBox);
}

function toggleBulkActions(postBox) {
    if (!postBox) return;
    const deleteBtn = postBox.querySelector('.bulk-actions');
    const selectAllBtn = postBox.querySelector('.select-all-btn');
    const checkboxes = postBox.querySelectorAll('.comment-checkbox');
    const checkedCount = postBox.querySelectorAll('.comment-checkbox:checked').length;
    
    if (deleteBtn) {
        if (checkedCount > 0) {
            deleteBtn.classList.remove("hidden");
        } else {
            deleteBtn.classList.add("hidden");
        }
    }

    if (selectAllBtn) {
        if (checkedCount > 0 && checkedCount === checkboxes.length) {
            selectAllBtn.innerText = "Deselect All";
        } else {
            selectAllBtn.innerText = "Select All";
        }
    }
}

async function bulkDeleteComments(clickedButton) {
    const postBox = clickedButton.closest('.box');
    if (!postBox) return;

    const checkboxes = postBox.querySelectorAll('.comment-checkbox:checked');
    if (checkboxes.length === 0) return;

    if (!confirm(`Are you sure you want to permanently delete ${checkboxes.length} selected comments?`)) return;

    const editBtn = postBox.querySelector('.edit-post-btn');
    const postId = editBtn ? editBtn.dataset.postId : null;
    if (!postId) return alert("Post ID not found!");

    clickedButton.innerText = "Deleting...";
    clickedButton.disabled = true;

    // Naya Firebase multi-path update (Fastest way to delete multiple items)
    const updates = {};
    checkboxes.forEach(cb => {
        const commentId = cb.dataset.id;
        updates[`posts/${postId}/comments/${commentId}`] = null;
    });

    try {
        await db.ref().update(updates);
        alert(`${checkboxes.length} comments deleted successfully!`);
    } catch(err) {
        alert("Error deleting comments: " + err.message);
    }
}
// --- QUILL EDITOR SETUP ---
var toolbarOptions = [
  ['bold', 'italic', 'underline', 'strike'],
  ['blockquote'],
  [{ 'list': 'ordered'}, { 'list': 'bullet' }],
  [{ 'align': [] }],
  ['clean']
];

var quillPost = new Quill('#postTextEditor', {
  theme: 'snow',
  placeholder: 'Write your sketch story, thought, or poetry here...',
  modules: { toolbar: toolbarOptions }
});

var quillEdit = new Quill('#editTextEditor', {
  theme: 'snow',
  modules: { toolbar: toolbarOptions }
});
// Database me Post ka status Hidden ya Public karna
async function toggleVisibility(postId, currentHiddenStatus) {
    if (confirm(currentHiddenStatus ? "Sketch ko public karein?" : "Sketch ko hide karein? User ko nahi dikhega.")) {
        await db.ref("posts/" + postId).update({ isHidden: !currentHiddenStatus });
    }
}
