// Momentie - AR Photo Guide App
// Perfect Frame Implementation

class MomentieApp {
    constructor() {
        // DOM Elements
        this.screens = {
            splash: document.getElementById('splash-screen'),
            camera: document.getElementById('camera-screen'),
            preview: document.getElementById('preview-screen'),
            gallery: document.getElementById('gallery-screen')
        };

        this.elements = {
            video: document.getElementById('camera-feed'),
            overlayCanvas: document.getElementById('overlay-canvas'),
            poseCanvas: document.getElementById('pose-canvas'),
            guideFrame: document.getElementById('guide-frame'),
            alignmentFeedback: document.getElementById('alignment-feedback'),
            feedbackText: document.querySelector('.feedback-text'),
            timerCountdown: document.getElementById('timer-countdown'),
            countdownNumber: document.querySelector('.countdown-number'),
            previewImage: document.getElementById('preview-image'),
            galleryGrid: document.getElementById('gallery-grid'),
            galleryEmpty: document.getElementById('gallery-empty'),
            galleryPreview: document.querySelector('.gallery-preview'),
            settingsPanel: document.getElementById('settings-panel'),
            gridOverlay: document.getElementById('grid-overlay'),
            levelIndicator: document.getElementById('level-indicator'),
            levelBubble: document.querySelector('.level-bubble')
        };

        // State
        this.state = {
            currentScreen: 'splash',
            cameraFacing: 'environment',
            currentGuide: 'none',
            timerDuration: 0,
            isCapturing: false,
            flashEnabled: false,
            poseDetectionEnabled: true,
            gridEnabled: false,
            levelEnabled: false,
            soundEnabled: true,
            photos: [],
            stream: null,
            pose: null,
            deviceOrientation: { alpha: 0, beta: 0, gamma: 0 }
        };

        // Contexts
        this.overlayCtx = this.elements.overlayCanvas.getContext('2d');
        this.poseCtx = this.elements.poseCanvas.getContext('2d');

        // Initialize
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadPhotosFromStorage();
        this.updateGalleryPreview();
    }

    bindEvents() {
        // Start button
        document.getElementById('start-btn').addEventListener('click', () => {
            this.showScreen('camera');
            this.startCamera();
        });

        // Close buttons
        document.getElementById('close-btn').addEventListener('click', () => {
            this.stopCamera();
            this.showScreen('splash');
        });

        document.getElementById('preview-close-btn').addEventListener('click', () => {
            this.showScreen('camera');
        });

        document.getElementById('gallery-close-btn').addEventListener('click', () => {
            this.showScreen('camera');
        });

        // Camera controls
        document.getElementById('capture-btn').addEventListener('click', () => {
            this.capturePhoto();
        });

        document.getElementById('switch-camera-btn').addEventListener('click', () => {
            this.switchCamera();
        });

        document.getElementById('flash-btn').addEventListener('click', () => {
            this.toggleFlash();
        });

        // Gallery
        document.getElementById('gallery-btn').addEventListener('click', () => {
            this.showScreen('gallery');
            this.renderGallery();
        });

        // Settings
        document.getElementById('settings-btn').addEventListener('click', () => {
            this.toggleSettings(true);
        });

        document.getElementById('settings-close-btn').addEventListener('click', () => {
            this.toggleSettings(false);
        });

        // Settings toggles
        document.getElementById('pose-detection-toggle').addEventListener('change', (e) => {
            this.state.poseDetectionEnabled = e.target.checked;
            if (e.target.checked && this.state.stream) {
                this.initPoseDetection();
            }
        });

        document.getElementById('grid-toggle').addEventListener('change', (e) => {
            this.state.gridEnabled = e.target.checked;
            this.elements.gridOverlay.classList.toggle('hidden', !e.target.checked);
        });

        document.getElementById('level-toggle').addEventListener('change', (e) => {
            this.state.levelEnabled = e.target.checked;
            this.elements.levelIndicator.classList.toggle('hidden', !e.target.checked);
            if (e.target.checked) {
                this.startDeviceOrientation();
            }
        });

        document.getElementById('sound-toggle').addEventListener('change', (e) => {
            this.state.soundEnabled = e.target.checked;
        });

        // Guide selection
        document.querySelectorAll('.guide-option').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const guide = e.currentTarget.dataset.guide;
                this.setGuide(guide);
            });
        });

        // Timer selection
        document.querySelectorAll('.timer-option').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const timer = parseInt(e.currentTarget.dataset.timer);
                this.setTimer(timer);
            });
        });

        // Preview actions
        document.getElementById('retake-btn').addEventListener('click', () => {
            this.showScreen('camera');
        });

        document.getElementById('save-btn').addEventListener('click', () => {
            this.savePhoto();
        });

        // Settings overlay click to close
        document.addEventListener('click', (e) => {
            if (this.elements.settingsPanel.classList.contains('visible')) {
                if (!this.elements.settingsPanel.contains(e.target) &&
                    e.target.id !== 'settings-btn') {
                    this.toggleSettings(false);
                }
            }
        });
    }

    showScreen(screenName) {
        Object.keys(this.screens).forEach(key => {
            this.screens[key].classList.remove('active');
        });
        this.screens[screenName].classList.add('active');
        this.state.currentScreen = screenName;
    }

    async startCamera() {
        try {
            const constraints = {
                video: {
                    facingMode: this.state.cameraFacing,
                    width: { ideal: 1920 },
                    height: { ideal: 1080 }
                },
                audio: false
            };

            this.state.stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.elements.video.srcObject = this.state.stream;

            this.elements.video.onloadedmetadata = () => {
                this.resizeCanvases();
                if (this.state.poseDetectionEnabled) {
                    this.initPoseDetection();
                }
            };
        } catch (error) {
            console.error('Camera access error:', error);
            alert('카메라에 접근할 수 없습니다. 권한을 확인해주세요.');
        }
    }

    stopCamera() {
        if (this.state.stream) {
            this.state.stream.getTracks().forEach(track => track.stop());
            this.state.stream = null;
        }
    }

    async switchCamera() {
        this.state.cameraFacing = this.state.cameraFacing === 'environment' ? 'user' : 'environment';
        this.stopCamera();
        await this.startCamera();
    }

    resizeCanvases() {
        const video = this.elements.video;
        const width = video.videoWidth;
        const height = video.videoHeight;

        this.elements.overlayCanvas.width = width;
        this.elements.overlayCanvas.height = height;
        this.elements.poseCanvas.width = width;
        this.elements.poseCanvas.height = height;
    }

    initPoseDetection() {
        if (typeof Pose === 'undefined') {
            console.warn('MediaPipe Pose not loaded');
            return;
        }

        this.state.pose = new Pose({
            locateFile: (file) => {
                return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;
            }
        });

        this.state.pose.setOptions({
            modelComplexity: 1,
            smoothLandmarks: true,
            enableSegmentation: false,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
        });

        this.state.pose.onResults((results) => {
            this.onPoseResults(results);
        });

        this.startPoseDetection();
    }

    async startPoseDetection() {
        if (!this.state.pose || !this.state.stream) return;

        const detectFrame = async () => {
            if (this.state.currentScreen !== 'camera' || !this.state.poseDetectionEnabled) return;

            try {
                await this.state.pose.send({ image: this.elements.video });
            } catch (e) {
                console.warn('Pose detection error:', e);
            }

            requestAnimationFrame(detectFrame);
        };

        detectFrame();
    }

    onPoseResults(results) {
        this.poseCtx.clearRect(0, 0, this.elements.poseCanvas.width, this.elements.poseCanvas.height);

        if (results.poseLandmarks && this.state.currentGuide !== 'none') {
            this.drawPoseLandmarks(results.poseLandmarks);
            this.checkAlignment(results.poseLandmarks);
        }
    }

    drawPoseLandmarks(landmarks) {
        const canvas = this.elements.poseCanvas;
        const ctx = this.poseCtx;

        // Draw connections
        const connections = [
            [11, 12], // shoulders
            [11, 13], [13, 15], // left arm
            [12, 14], [14, 16], // right arm
            [11, 23], [12, 24], // torso
            [23, 24], // hips
            [23, 25], [25, 27], // left leg
            [24, 26], [26, 28]  // right leg
        ];

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.lineWidth = 2;

        connections.forEach(([i, j]) => {
            const p1 = landmarks[i];
            const p2 = landmarks[j];

            if (p1.visibility > 0.5 && p2.visibility > 0.5) {
                ctx.beginPath();
                ctx.moveTo(p1.x * canvas.width, p1.y * canvas.height);
                ctx.lineTo(p2.x * canvas.width, p2.y * canvas.height);
                ctx.stroke();
            }
        });

        // Draw key points
        const keyPoints = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';

        keyPoints.forEach(i => {
            const point = landmarks[i];
            if (point.visibility > 0.5) {
                ctx.beginPath();
                ctx.arc(point.x * canvas.width, point.y * canvas.height, 4, 0, 2 * Math.PI);
                ctx.fill();
            }
        });
    }

    checkAlignment(landmarks) {
        if (this.state.currentGuide === 'none') {
            this.hideAlignmentFeedback();
            return;
        }

        const leftShoulder = landmarks[11];
        const rightShoulder = landmarks[12];
        const nose = landmarks[0];

        // Check if person is detected
        if (leftShoulder.visibility < 0.5 || rightShoulder.visibility < 0.5) {
            this.showAlignmentFeedback('사람을 프레임 안에 위치시켜주세요', false);
            return;
        }

        // Calculate center
        const centerX = (leftShoulder.x + rightShoulder.x) / 2;
        const centerY = (leftShoulder.y + rightShoulder.y) / 2;

        // Check alignment
        const isHorizontallyAligned = Math.abs(centerX - 0.5) < 0.1;
        const shoulderDiff = Math.abs(leftShoulder.y - rightShoulder.y);
        const isLevel = shoulderDiff < 0.03;

        // Check vertical position based on guide type
        let isVerticallyAligned = false;
        if (this.state.currentGuide === 'portrait') {
            isVerticallyAligned = centerY > 0.3 && centerY < 0.6;
        } else {
            isVerticallyAligned = centerY > 0.25 && centerY < 0.65;
        }

        if (isHorizontallyAligned && isVerticallyAligned && isLevel) {
            this.showAlignmentFeedback('완벽해요!', true);
        } else if (!isLevel) {
            this.showAlignmentFeedback('카메라를 수평으로 맞춰주세요', false);
        } else if (!isHorizontallyAligned) {
            const direction = centerX < 0.5 ? '오른쪽' : '왼쪽';
            this.showAlignmentFeedback(`${direction}으로 조금 이동해주세요`, false);
        } else if (!isVerticallyAligned) {
            const direction = centerY < 0.4 ? '아래' : '위';
            this.showAlignmentFeedback(`${direction}로 이동해주세요`, false);
        }
    }

    showAlignmentFeedback(message, isAligned) {
        this.elements.feedbackText.textContent = message;
        this.elements.alignmentFeedback.classList.add('visible');
        this.elements.alignmentFeedback.classList.toggle('aligned', isAligned);
    }

    hideAlignmentFeedback() {
        this.elements.alignmentFeedback.classList.remove('visible', 'aligned');
    }

    setGuide(guide) {
        this.state.currentGuide = guide;

        // Update UI
        document.querySelectorAll('.guide-option').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.guide === guide);
        });

        // Update guide frame
        if (guide === 'none') {
            this.elements.guideFrame.classList.add('hidden');
            this.hideAlignmentFeedback();
        } else {
            this.elements.guideFrame.classList.remove('hidden');
            this.elements.guideFrame.dataset.guide = guide;
            this.updateGuideFrame(guide);
        }
    }

    updateGuideFrame(guide) {
        const silhouette = this.elements.guideFrame.querySelector('.guide-silhouette');

        // Reset styles
        silhouette.style.width = '';
        silhouette.style.height = '';
        silhouette.style.borderRadius = '';

        switch (guide) {
            case 'portrait':
                silhouette.style.width = '140px';
                silhouette.style.height = '280px';
                silhouette.style.borderRadius = '70px 70px 50px 50px';
                break;
            case 'couple':
                silhouette.style.width = '220px';
                silhouette.style.height = '280px';
                silhouette.style.borderRadius = '70px 70px 50px 50px';
                break;
            case 'group':
                silhouette.style.width = '300px';
                silhouette.style.height = '220px';
                silhouette.style.borderRadius = '20px';
                break;
        }
    }

    setTimer(duration) {
        this.state.timerDuration = duration;

        document.querySelectorAll('.timer-option').forEach(btn => {
            btn.classList.toggle('active', parseInt(btn.dataset.timer) === duration);
        });
    }

    toggleFlash() {
        this.state.flashEnabled = !this.state.flashEnabled;
        const flashBtn = document.getElementById('flash-btn');
        flashBtn.style.color = this.state.flashEnabled ? '#ffd700' : '#fff';

        // Apply torch if supported
        if (this.state.stream) {
            const track = this.state.stream.getVideoTracks()[0];
            if (track.getCapabilities && track.getCapabilities().torch) {
                track.applyConstraints({
                    advanced: [{ torch: this.state.flashEnabled }]
                });
            }
        }
    }

    toggleSettings(show) {
        if (show) {
            this.elements.settingsPanel.classList.remove('hidden');
            setTimeout(() => {
                this.elements.settingsPanel.classList.add('visible');
            }, 10);
        } else {
            this.elements.settingsPanel.classList.remove('visible');
            setTimeout(() => {
                this.elements.settingsPanel.classList.add('hidden');
            }, 300);
        }
    }

    async capturePhoto() {
        if (this.state.isCapturing) return;

        if (this.state.timerDuration > 0) {
            await this.startCountdown();
        }

        this.state.isCapturing = true;

        // Create flash effect
        this.createFlashEffect();

        // Play sound
        if (this.state.soundEnabled) {
            this.playShutterSound();
        }

        // Capture from video
        const canvas = document.createElement('canvas');
        const video = this.elements.video;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        const ctx = canvas.getContext('2d');

        // Flip if front camera
        if (this.state.cameraFacing === 'user') {
            ctx.translate(canvas.width, 0);
            ctx.scale(-1, 1);
        }

        ctx.drawImage(video, 0, 0);

        // Get image data
        const imageData = canvas.toDataURL('image/jpeg', 0.95);

        // Show preview
        this.elements.previewImage.src = imageData;
        this.showScreen('preview');

        this.state.isCapturing = false;
    }

    async startCountdown() {
        return new Promise((resolve) => {
            let count = this.state.timerDuration;
            this.elements.timerCountdown.classList.remove('hidden');
            this.elements.countdownNumber.textContent = count;

            const interval = setInterval(() => {
                count--;
                if (count > 0) {
                    this.elements.countdownNumber.textContent = count;
                } else {
                    clearInterval(interval);
                    this.elements.timerCountdown.classList.add('hidden');
                    resolve();
                }
            }, 1000);
        });
    }

    createFlashEffect() {
        const flash = document.createElement('div');
        flash.className = 'flash-effect';
        document.body.appendChild(flash);

        setTimeout(() => {
            flash.remove();
        }, 150);
    }

    playShutterSound() {
        // Create a simple beep sound using Web Audio API
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        gainNode.gain.value = 0.1;

        oscillator.start();
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        oscillator.stop(audioCtx.currentTime + 0.1);
    }

    savePhoto() {
        const imageData = this.elements.previewImage.src;

        // Add to photos array
        const photo = {
            id: Date.now(),
            data: imageData,
            timestamp: new Date().toISOString()
        };

        this.state.photos.unshift(photo);
        this.savePhotosToStorage();
        this.updateGalleryPreview();

        // Download the image
        const link = document.createElement('a');
        link.download = `momentie_${photo.id}.jpg`;
        link.href = imageData;
        link.click();

        this.showScreen('camera');
    }

    savePhotosToStorage() {
        try {
            // Only save last 20 photos to avoid storage issues
            const photosToSave = this.state.photos.slice(0, 20);
            localStorage.setItem('momentie_photos', JSON.stringify(photosToSave));
        } catch (e) {
            console.warn('Failed to save photos to storage:', e);
        }
    }

    loadPhotosFromStorage() {
        try {
            const saved = localStorage.getItem('momentie_photos');
            if (saved) {
                this.state.photos = JSON.parse(saved);
            }
        } catch (e) {
            console.warn('Failed to load photos from storage:', e);
        }
    }

    updateGalleryPreview() {
        if (this.state.photos.length > 0) {
            this.elements.galleryPreview.style.backgroundImage = `url(${this.state.photos[0].data})`;
        }
    }

    renderGallery() {
        const grid = this.elements.galleryGrid;
        grid.innerHTML = '';

        if (this.state.photos.length === 0) {
            this.elements.galleryEmpty.classList.remove('hidden');
            return;
        }

        this.elements.galleryEmpty.classList.add('hidden');

        this.state.photos.forEach(photo => {
            const item = document.createElement('div');
            item.className = 'gallery-item';
            item.style.backgroundImage = `url(${photo.data})`;
            item.addEventListener('click', () => {
                this.viewPhoto(photo);
            });
            grid.appendChild(item);
        });
    }

    viewPhoto(photo) {
        this.elements.previewImage.src = photo.data;
        this.showScreen('preview');

        // Modify save button behavior for viewing existing photos
        const saveBtn = document.getElementById('save-btn');
        saveBtn.textContent = '다운로드';
        saveBtn.onclick = () => {
            const link = document.createElement('a');
            link.download = `momentie_${photo.id}.jpg`;
            link.href = photo.data;
            link.click();
        };

        // Restore when going back
        document.getElementById('retake-btn').onclick = () => {
            saveBtn.textContent = '저장';
            saveBtn.onclick = () => this.savePhoto();
            this.showScreen('gallery');
        };
    }

    startDeviceOrientation() {
        if (typeof DeviceOrientationEvent !== 'undefined') {
            // iOS 13+ requires permission
            if (typeof DeviceOrientationEvent.requestPermission === 'function') {
                DeviceOrientationEvent.requestPermission()
                    .then(response => {
                        if (response === 'granted') {
                            window.addEventListener('deviceorientation', (e) => this.handleOrientation(e));
                        }
                    })
                    .catch(console.error);
            } else {
                window.addEventListener('deviceorientation', (e) => this.handleOrientation(e));
            }
        }
    }

    handleOrientation(event) {
        if (!this.state.levelEnabled) return;

        const gamma = event.gamma || 0; // Left/right tilt
        const beta = event.beta || 0;   // Front/back tilt

        // Normalize gamma to -45 to 45 range
        const normalizedGamma = Math.max(-45, Math.min(45, gamma));

        // Calculate bubble position (center is 50%)
        const bubblePosition = 50 + (normalizedGamma / 45) * 40;

        this.elements.levelBubble.style.left = `${bubblePosition}%`;

        // Add "level" class when nearly horizontal
        const isLevel = Math.abs(gamma) < 3 && Math.abs(beta - 90) < 10;
        this.elements.levelIndicator.classList.toggle('level', isLevel);
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new MomentieApp();
});
