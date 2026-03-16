import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    LogIn, LogOut, User as UserIcon, Camera, CameraOff, Send, ChefHat, Package,
    Phone, PhoneOff, X, ScanLine, Eye, EyeOff
} from 'lucide-react';
import { auth, signInWithGoogle, logout } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import './App.css';

// Constants for Vision
const VIDEO_QUALITY = 0.8;
const AUTO_SCAN_INTERVAL = 3000; // Send one frame every 3s to be balance performance/cost

const App = () => {
    // ─── State ─────────────────────────────────────────────────────────────
    const [messages, setMessages] = useState([
        { role: 'assistant', text: "👋 Hi! I'm CookLens. Enable the camera to scan your ingredients or click 'Start Live Session' to start talking!", id: 1 }
    ]);
    const [isLive, setIsLive] = useState(false);
    const [isAutoScan, setIsAutoScan] = useState(false);
    const [isCameraLoading, setIsCameraLoading] = useState(false);
    const [isCameraOn, setIsCameraOn] = useState(false);
    const [sightings, setSightings] = useState([]); // List of detected objects via vision
    const [lastSnapshot, setLastSnapshot] = useState(null);
    const [input, setInput] = useState('');
    const [image, setImage] = useState(null);
    const [preview, setPreview] = useState(null);
    const [user, setUser] = useState(null); // Firebase User state

    // ─── Refs ──────────────────────────────────────────────────────────────
    const ws = useRef(null);
    const micCleanup = useRef(null);
    const audioContext = useRef(null);
    const nextPlayTime = useRef(0);
    const chatEndRef = useRef(null);
    const fileInputRef = useRef(null);
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const cameraStream = useRef(null);

    // ─── Helpers ───────────────────────────────────────────────────────────
    const scrollToBottom = () => chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    useEffect(scrollToBottom, [messages]);

    const addMsg = useCallback((role, text, toolData = null) => {
        setMessages(prev => [...prev, { role, text, tool: toolData, id: Date.now() + Math.random() }]);
    }, []);

    // Monitor Auth State
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser);
            if (currentUser) {
                console.log('[auth] User logged in:', currentUser.email);
            }
        });
        return () => unsubscribe();
    }, []);

    const handleLogin = async () => {
        try {
            await signInWithGoogle();
        } catch (err) {
            console.error('Login error:', err);
            alert('Failed to sign in. Please try again.');
        }
    };

    const handleLogout = async () => {
        try {
            await logout();
            if (isLive) toggleLiveSession(); // Close live session on logout
        } catch (err) {
            console.error('Logout error:', err);
        }
    };

    const playAudioChunk = useCallback((base64Audio) => {
        try {
            if (!audioContext.current) {
                audioContext.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
            }
            const ctx = audioContext.current;
            if (ctx.state === 'suspended') ctx.resume();

            const binary = atob(base64Audio);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

            const int16 = new Int16Array(bytes.buffer);
            const float32 = new Float32Array(int16.length);
            for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768.0;

            const buf = ctx.createBuffer(1, float32.length, 24000);
            buf.getChannelData(0).set(float32);

            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.connect(ctx.destination);

            if (nextPlayTime.current < ctx.currentTime) nextPlayTime.current = ctx.currentTime;
            src.start(nextPlayTime.current);
            nextPlayTime.current += buf.duration;
        } catch (e) {
            console.error('Audio playback error:', e);
        }
    }, []);

    // ─── Camera Logic ──────────────────────────────────────────────────────
    const startCamera = async () => {
        setIsCameraLoading(true);
        setIsCameraOn(true);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
            cameraStream.current = stream;
            setIsCameraLoading(false);
        } catch (err) {
            console.error('Camera error:', err);
            setIsCameraLoading(false);
            setIsCameraOn(false);
            alert('Failed to access camera. Please ensure camera permissions are granted.');
        }
    };

    const stopCamera = () => {
        setIsAutoScan(false);
        if (cameraStream.current) {
            cameraStream.current.getTracks().forEach(t => t.stop());
            cameraStream.current = null;
        }
        if (videoRef.current) videoRef.current.srcObject = null;
        setIsCameraOn(false);
    };

    useEffect(() => {
        if (isCameraOn && !isCameraLoading && videoRef.current && cameraStream.current) {
            const video = videoRef.current;
            video.srcObject = cameraStream.current;
            video.play().catch(e => console.error("Video play error:", e));
        }
    }, [isCameraOn, isCameraLoading]);

    const captureAndSendFrame = useCallback((silent = false) => {
        if (!videoRef.current || !canvasRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', VIDEO_QUALITY);
        setLastSnapshot(dataUrl);

        if (ws.current?.readyState === WebSocket.OPEN) {
            const base64 = dataUrl.split(',')[1];
            ws.current.send(JSON.stringify({
                type: 'image',
                data: base64,
                mimeType: 'image/jpeg'
            }));
            if (!silent) {
                addMsg('assistant', '📷 Snapshot sent to CookLens for analysis...');
            }
        } else if (!silent) {
            addMsg('assistant', "⚠️ Please connect the Live Session first.");
        }
    }, [addMsg]);

    // Timer for Auto-Scan (Immersive Vision Mode)
    useEffect(() => {
        let timer = null;
        if (isLive && isCameraOn && isAutoScan) {
            timer = setInterval(() => {
                captureAndSendFrame(true);
            }, AUTO_SCAN_INTERVAL);
        }
        return () => { if (timer) clearInterval(timer); };
    }, [isLive, isCameraOn, isAutoScan, captureAndSendFrame]);

    const toggleCamera = () => isCameraOn ? stopCamera() : startCamera();

    // ─── WebSocket / Live Session ──────────────────────────────────────────
    const toggleLiveSession = async () => {
        if (isLive) {
            if (micCleanup.current) micCleanup.current();
            if (ws.current) ws.current.close();
            setIsLive(false);
            return;
        }

        try {
            const uid = user ? user.uid : 'guest';
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const host = window.location.hostname === 'localhost' ? 'localhost:8001' : window.location.host;
            ws.current = new WebSocket(`${protocol}//${host}/ws?uid=${uid}`);
            ws.current.onopen = () => {
                setIsLive(true);
                addMsg('assistant', '🔴 Connected! Feel free to talk or send ingredient photos!');
            };
            ws.current.onmessage = (event) => {
                const data = JSON.parse(event.data);
                if (data.text) addMsg('assistant', data.text);
                if (data.tools?.length) {
                    data.tools.forEach(t => {
                        addMsg('tool', `🔧 Tool: **${t.name}**`, t);
                        // Intercept vision sightings (Robust check)
                        if (t.name === 'report_sightings') {
                            console.log('[vision] sighting received:', t.args);
                            const newElements = t.args?.elements
                                ? (Array.isArray(t.args.elements) ? t.args.elements : [String(t.args.elements)])
                                : [];

                            setSightings(prev => {
                                const combined = [...new Set([...newElements, ...prev])];
                                return combined.slice(0, 8);
                            });
                        }
                    });
                }
                if (data.audio) playAudioChunk(data.audio);
            };
            ws.current.onclose = () => setIsLive(false);
            ws.current.onerror = () => addMsg('assistant', '❌ Connection error. Ensure the API server is running.');

            // Mic Capture
            const stream = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 16000, channelCount: 1 } });
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
            await audioCtx.audioWorklet.addModule('/pcm-recorder-processor.js');
            const micNode = audioCtx.createMediaStreamSource(stream);
            const worklet = new AudioWorkletNode(audioCtx, 'pcm-recorder-processor');

            worklet.port.onmessage = (e) => {
                if (ws.current?.readyState === WebSocket.OPEN) {
                    const f32 = e.data;
                    const i16 = new Int16Array(f32.length);
                    for (let i = 0; i < f32.length; i++) i16[i] = f32[i] * 0x7fff;
                    ws.current.send(i16.buffer);
                }
            };
            micNode.connect(worklet);

            micCleanup.current = () => {
                stream.getTracks().forEach(t => t.stop());
                worklet.disconnect(); micNode.disconnect();
                if (audioCtx.state !== 'closed') audioCtx.close();
            };
        } catch (err) {
            alert('Failed to start session. Please ensure microphone access is granted.');
        }
    };

    // ─── Other UI Handlers ─────────────────────────────────────────────────
    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) { setImage(file); setPreview(URL.createObjectURL(file)); }
    };

    const clearImage = () => {
        setImage(null); setPreview(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSendText = () => {
        if (!input && !image) return;
        addMsg('user', input, null);
        if (ws.current?.readyState === WebSocket.OPEN) {
            if (input) ws.current.send(JSON.stringify({ text: input }));
            if (image) {
                const reader = new FileReader();
                reader.onloadend = () => {
                    const b64 = reader.result.split(',')[1];
                    ws.current.send(JSON.stringify({ type: 'image', data: b64, mimeType: 'image/jpeg' }));
                };
                reader.readAsDataURL(image);
            }
        } else {
            addMsg('assistant', "⚠️ Please start the Live Session first.");
        }
        setInput(''); clearImage();
    };

    useEffect(() => () => {
        if (micCleanup.current) micCleanup.current();
        if (ws.current) ws.current.close();
        if (cameraStream.current) cameraStream.current.getTracks().forEach(t => t.stop());
    }, []);

    // ─── Render ────────────────────────────────────────────────────────────
    return (
        <div className="app-container">
            <header className="premium-header">
                <div className="logo">
                    <ChefHat className="logo-icon" size={32} />
                    <span>CookLens Live</span>
                </div>
                <nav className="header-nav">
                    {user ? (
                        <div className="user-profile">
                            {user.photoURL ? (
                                <img src={user.photoURL} alt="Profile" className="user-avatar" />
                            ) : (
                                <div className="user-avatar"><UserIcon size={16} /></div>
                            )}
                            <button onClick={handleLogout} className="icon-btn-micro" title="Logout"><LogOut size={16} /></button>
                        </div>
                    ) : (
                        <button onClick={handleLogin} className="login-btn">
                            <LogIn size={18} />
                            <span>Sign In</span>
                        </button>
                    )}
                    <button onClick={toggleCamera} className={`header-cam-btn ${isCameraOn ? 'cam-active' : ''}`}>
                        {isCameraOn ? <CameraOff size={20} /> : <Camera size={20} />}
                        <span className="btn-label">{isCameraOn ? 'Camera Off' : 'Scan Pantry'}</span>
                    </button>
                    <button onClick={toggleLiveSession} className={`live-btn ${isLive ? 'active' : ''}`}>
                        {isLive ? <Phone className="pulsing-icon" size={18} /> : <PhoneOff size={18} />}
                        {isLive ? 'End Session' : 'Start Live Session'}
                    </button>
                </nav>
            </header>

            {/* Camera Preview Overlay & Vision HUD */}
            {isCameraOn && (
                <motion.div className="camera-overlay" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
                    <div className="camera-header">
                        <span className="camera-label">
                            <span className={`cam-dot ${isLive && isAutoScan ? 'scanning' : ''}`}></span>
                            {isAutoScan ? 'Auto-Scan Active' : 'Manual Mode'}
                        </span>
                        <div className="cam-header-actions">
                            <button className="icon-btn-micro" onClick={() => { stopCamera(); startCamera(); }} title="Refresh Camera"><ScanLine size={12} /></button>
                            <button className={`auto-scan-toggle ${isAutoScan ? 'active' : ''}`} onClick={() => setIsAutoScan(!isAutoScan)}>
                                {isAutoScan ? <Eye size={14} /> : <EyeOff size={14} />}
                                <span>{isAutoScan ? 'HUD ON' : 'HUD OFF'}</span>
                            </button>
                            <button className="close-btn" onClick={stopCamera}><X size={14} /></button>
                        </div>
                    </div>

                    <div className="camera-viewport">
                        {isCameraLoading && <div className="cam-loading">Initializing Camera...</div>}
                        <video ref={videoRef} className="camera-feed" muted playsInline autoPlay style={{ transform: 'scaleX(-1)' }} />

                        {/* Real-time Sightings HUD inside viewport */}
                        {sightings.length > 0 && (
                            <div className="hud-sightings">
                                {sightings.map((item, idx) => (
                                    <motion.div
                                        key={idx}
                                        className="hud-tag"
                                        initial={{ x: 20, opacity: 0 }}
                                        animate={{ x: 0, opacity: 1 }}
                                    >
                                        <div className="hud-dot" /> {item}
                                    </motion.div>
                                ))}
                            </div>
                        )}
                    </div>

                    {lastSnapshot && (
                        <div className="snapshot-preview">
                            <img src={lastSnapshot} alt="Snapshot" />
                            <span>Vision Buffer</span>
                        </div>
                    )}

                    <div className="scan-actions">
                        <button onClick={() => captureAndSendFrame(false)} className={`capture-btn ${isLive ? 'ready' : ''}`} disabled={isAutoScan}>
                            <ScanLine size={16} />
                            {isAutoScan ? 'AI Processing...' : 'Send Snapshot'}
                        </button>
                    </div>
                </motion.div>
            )}

            <canvas ref={canvasRef} style={{ display: 'none' }} />

            <main className="chat-interface">
                <div className="messages-container">
                    <AnimatePresence>
                        {messages.map(m => (
                            <motion.div key={m.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className={`message-wrapper ${m.role === 'user' ? 'user' : 'assistant'}`}>
                                <div className="message-card">
                                    {m.text && <div className="message-content">{m.text}</div>}
                                    {m.tool && <div className="tool-logs"><div className="tool-badge"><Package size={14} /> {m.tool.name} executed</div></div>}
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                    <div ref={chatEndRef} />
                </div>

                <div className="input-area">
                    <div className="input-glass">
                        {preview && <div className="preview-container"><img src={preview} alt="P" /><button onClick={clearImage} className="close-btn"><X size={16} /></button></div>}
                        <div className="controls">
                            <button className="icon-btn" onClick={() => fileInputRef.current.click()}><Camera size={24} /></button>
                            <input type="file" hidden ref={fileInputRef} onChange={handleImageChange} accept="image/*" />
                            <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSendText()} placeholder={isLive ? "Talk or type a message..." : "Start Live Session to interact..."} className="main-input" />
                            <button className={`send-btn ${input || image ? 'active' : ''}`} onClick={handleSendText}><Send size={20} /></button>
                        </div>
                    </div>
                </div>
            </main>
            <div className="bg-blur-1"></div>
            <div className="bg-blur-2"></div>
        </div>
    );
};

export default App;
