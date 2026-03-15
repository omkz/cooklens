import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, CameraOff, Send, ChefHat, Package, Phone, PhoneOff, X, RefrigeratorIcon, ScanLine, Eye, EyeOff } from 'lucide-react';
import './App.css';

const VIDEO_QUALITY = 0.8; // JPEG quality
const CANVAS_W = 640;
const CANVAS_H = 480;
const AUTO_SCAN_INTERVAL = 2000; // 1 frame every 2 seconds for auto-mode

const App = () => {
    const [messages, setMessages] = useState([
        { role: 'assistant', text: '👋 Halo! Saya CookLens. Klik "Start Live Session" untuk mulai bicara, atau aktifkan kamera untuk scan bahan di kulkas!', id: 1 }
    ]);
    const [isLive, setIsLive] = useState(false);
    const [isScanning, setIsScanning] = useState(false);
    const [isAutoScan, setIsAutoScan] = useState(false);
    const [lastSnapshot, setLastSnapshot] = useState(null); // dataUrl for preview
    const [input, setInput] = useState('');
    const [image, setImage] = useState(null);
    const [preview, setPreview] = useState(null);

    const ws = useRef(null);
    const micCleanup = useRef(null);
    const audioContext = useRef(null);
    const nextPlayTime = useRef(0);
    const chatEndRef = useRef(null);
    const fileInputRef = useRef(null);
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const cameraStream = useRef(null);
    const videoFrameTimer = useRef(null);
    const [isCameraOn, setIsCameraOn] = useState(false);

    const scrollToBottom = () => chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    useEffect(scrollToBottom, [messages]);

    // ── Audio Playback ──────────────────────────────────────────────────────
    const playAudioChunk = useCallback((base64Audio) => {
        try {
            if (!audioContext.current) {
                audioContext.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
            }
            const ctx = audioContext.current;
            if (ctx.state === 'suspended') ctx.resume();

            // Gemini Live returns 24kHz PCM Int16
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

    // ── Camera ──────────────────────────────────────────────────────────────
    const startCamera = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { width: CANVAS_W, height: CANVAS_H }, audio: false });
            cameraStream.current = stream;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.play();
            }
            setIsCameraOn(true);

            // Start sending frames if already live
            if (ws.current?.readyState === WebSocket.OPEN) {
                startSendingVideoFrames();
            }
        } catch (err) {
            console.error('Camera error:', err);
            alert('Could not access camera. Please grant camera permission.');
        }
    };

    const stopCamera = () => {
        stopSendingVideoFrames();
        if (cameraStream.current) {
            cameraStream.current.getTracks().forEach(t => t.stop());
            cameraStream.current = null;
        }
        if (videoRef.current) videoRef.current.srcObject = null;
        setIsCameraOn(false);
    };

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
                console.log('[camera] manual frame sent');
                addMsg('assistant', '📷 Foto terkirim ke CookLens untuk dianalisis...');
            }
        } else if (!silent) {
            addMsg('assistant', "⚠️ Start Live Session terlebih dahulu untuk mengirim foto ke CookLens.");
        }
    }, [addMsg]);

    // Timer for Auto-Scan
    useEffect(() => {
        let timer = null;
        if (isLive && isCameraOn && isAutoScan) {
            console.log('[auto-scan] timer started');
            timer = setInterval(() => {
                captureAndSendFrame(true);
            }, AUTO_SCAN_INTERVAL);
        }
        return () => {
            if (timer) clearInterval(timer);
        };
    }, [isLive, isCameraOn, isAutoScan, captureAndSendFrame]);

    const toggleCamera = () => {
        if (isCameraOn) stopCamera();
        else startCamera();
    };

    // ── Live Session ────────────────────────────────────────────────────────
    const toggleLiveSession = async () => {
        if (isLive) {
            if (micCleanup.current) micCleanup.current();
            if (ws.current) ws.current.close();
            setIsLive(false);
            return;
        }

        try {
            ws.current = new WebSocket('ws://localhost:8001/ws');

            ws.current.onopen = () => {
                setIsLive(true);
                addMsg('assistant', '🔴 Connected! Silakan bicara atau klik "📷 Kirim ke CookLens" saat kamera aktif untuk scan bahan!');
            };

            ws.current.onmessage = (event) => {
                const data = JSON.parse(event.data);
                if (data.text) addMsg('assistant', data.text);
                if (data.tools?.length) {
                    data.tools.forEach(t => addMsg('tool', `🔧 Tool: **${t.name}**`, t));
                }
                if (data.audio) playAudioChunk(data.audio);
            };

            ws.current.onclose = () => {
                setIsLive(false);
            };

            ws.current.onerror = (e) => {
                console.error('WebSocket error:', e);
                addMsg('assistant', '❌ Connection error. Is the API server running on port 8001?');
            };

            // ── Microphone via AudioWorklet ──────────────────────────────
            const stream = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 16000, channelCount: 1 } });
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
            await audioCtx.audioWorklet.addModule('/pcm-recorder-processor.js');
            const micNode = audioCtx.createMediaStreamSource(stream);
            const worklet = new AudioWorkletNode(audioCtx, 'pcm-recorder-processor');

            worklet.port.onmessage = (e) => {
                if (ws.current?.readyState !== WebSocket.OPEN) return;
                const f32 = e.data;
                const i16 = new Int16Array(f32.length);
                for (let i = 0; i < f32.length; i++) i16[i] = f32[i] * 0x7fff;
                ws.current.send(i16.buffer);
            };
            micNode.connect(worklet);

            micCleanup.current = () => {
                stream.getTracks().forEach(t => t.stop());
                worklet.disconnect();
                micNode.disconnect();
                if (audioCtx.state !== 'closed') audioCtx.close();
            };

        } catch (err) {
            console.error('Live session error:', err);
            alert('Could not start Live Session. Ensure mic permissions are granted and API server is running on port 8001.');
        }
    };

    // ── Helpers ─────────────────────────────────────────────────────────────
    const addMsg = (role, text, toolData = null) => {
        setMessages(prev => [...prev, { role, text, tool: toolData, id: Date.now() + Math.random() }]);
    };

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
                    ws.current.send(JSON.stringify({ realtime_video: b64 }));
                };
                reader.readAsDataURL(image);
            }
        } else {
            addMsg('assistant', "⚠️ Klik 'Start Live Session' terlebih dahulu untuk menghubungkan ke CookLens.");
        }

        setInput(''); clearImage();
    };

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (micCleanup.current) micCleanup.current();
            if (ws.current) ws.current.close();
            if (cameraStream.current) cameraStream.current.getTracks().forEach(t => t.stop());
        };
    }, []);

    // ── Render ───────────────────────────────────────────────────────────────
    return (
        <div className="app-container">
            <header className="premium-header">
                <div className="logo">
                    <ChefHat className="logo-icon" size={32} />
                    <span>CookLens Live</span>
                </div>
                <nav className="header-nav">
                    <button
                        onClick={toggleCamera}
                        className={`icon-btn header-cam-btn ${isCameraOn ? 'cam-active' : ''}`}
                        title={isCameraOn ? 'Turn off camera' : 'Scan fridge with camera'}
                    >
                        {isCameraOn ? <CameraOff size={20} /> : <Camera size={20} />}
                        <span className="btn-label">{isCameraOn ? 'Camera Off' : 'Scan Kulkas'}</span>
                    </button>
                    <button onClick={toggleLiveSession} className={`live-btn ${isLive ? 'active' : ''}`}>
                        {isLive ? <Phone className="pulsing-icon" size={18} /> : <PhoneOff size={18} />}
                        {isLive ? 'End Session' : 'Start Live Session'}
                    </button>
                </nav>
            </header>

            {/* Camera Preview Overlay */}
            {isCameraOn && (
                <motion.div
                    className="camera-overlay"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                >
                    <div className="camera-header">
                        <span className="camera-label">
                            <span className={`cam-dot ${isLive && isAutoScan ? 'scanning' : ''}`}></span>
                            {isAutoScan ? 'Auto-Scan Active (1 FPS)' : 'Manual Mode'}
                        </span>
                        <div className="cam-header-actions">
                            <button
                                className={`auto-scan-toggle ${isAutoScan ? 'active' : ''}`}
                                onClick={() => setIsAutoScan(!isAutoScan)}
                                title={isAutoScan ? 'Matikan Auto-Scan' : 'Aktifkan Auto-Scan (Immersive)'}
                            >
                                {isAutoScan ? <Eye size={14} /> : <EyeOff size={14} />}
                                <span>{isAutoScan ? 'Auto' : 'Manual'}</span>
                            </button>
                            <button className="close-btn" onClick={stopCamera}><X size={14} /></button>
                        </div>
                    </div>
                    <video ref={videoRef} className="camera-feed" muted playsInline autoPlay />
                    {lastSnapshot && (
                        <div className="snapshot-preview">
                            <img src={lastSnapshot} alt="Last capture" />
                            <span>{isAutoScan ? 'Streaming...' : 'Terakhir dikirim'}</span>
                        </div>
                    )}
                    <div className="scan-actions">
                        <button
                            onClick={() => captureAndSendFrame(false)}
                            className={`capture-btn ${isLive ? 'ready' : ''}`}
                            disabled={isAutoScan}
                        >
                            <ScanLine size={16} />
                            {isAutoScan ? 'Auto-Scan Berjalan' : 'Kirim ke CookLens'}
                        </button>
                    </div>
                </motion.div>
            )}
            {/* Hidden canvas for frame capture */}
            <canvas ref={canvasRef} style={{ display: 'none' }} />

            <main className="chat-interface">
                <div className="messages-container">
                    <AnimatePresence>
                        {messages.map((m) => (
                            <motion.div
                                key={m.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={`message-wrapper ${m.role === 'user' ? 'user' : 'assistant'}`}
                            >
                                <div className="message-card">
                                    {m.image && <img src={m.image} alt="Upload" className="message-image" />}
                                    {m.text && <div className="message-content">{m.text}</div>}
                                    {m.tool && (
                                        <div className="tool-logs">
                                            <div className="tool-badge">
                                                <Package size={14} /> {m.tool.name} executed
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                    <div ref={chatEndRef} />
                </div>

                <div className="input-area">
                    <div className="input-glass">
                        {preview && (
                            <div className="preview-container">
                                <img src={preview} alt="Preview" />
                                <button onClick={clearImage} className="close-btn"><X size={16} /></button>
                            </div>
                        )}
                        <div className="controls">
                            <button className="icon-btn" onClick={() => fileInputRef.current.click()} title="Upload photo">
                                <Camera size={24} />
                            </button>
                            <input type="file" hidden ref={fileInputRef} onChange={handleImageChange} accept="image/*" />
                            <input
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSendText()}
                                placeholder={isLive ? "Ketik pesan atau langsung bicara..." : "Mulai Live Session lalu bicara atau ketik..."}
                                className="main-input"
                            />
                            <button className={`send-btn ${input || image ? 'active' : ''}`} onClick={handleSendText}>
                                <Send size={20} />
                            </button>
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
