import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Send, ChefHat, Package, Loader2, Phone, PhoneOff, X } from 'lucide-react';
import './App.css';

const App = () => {
    const [messages, setMessages] = useState([
        { role: 'assistant', text: 'Live Session Ready! Connect to start chatting with your voice.', id: 1 }
    ]);
    const [isLive, setIsLive] = useState(false);
    const [input, setInput] = useState('');
    const [image, setImage] = useState(null);
    const [preview, setPreview] = useState(null);

    const ws = useRef(null);
    const mediaRecorder = useRef(null);
    const audioContext = useRef(null);
    const nextPlayTime = useRef(0);
    const chatEndRef = useRef(null);
    const fileInputRef = useRef(null);

    const scrollToBottom = () => chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    useEffect(scrollToBottom, [messages]);

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setImage(file);
            setPreview(URL.createObjectURL(file));
        }
    };

    const clearImage = () => {
        setImage(null);
        setPreview(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const playAudioChunk = (base64Audio) => {
        try {
            if (!audioContext.current) {
                audioContext.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
            }

            const binaryString = window.atob(base64Audio);
            const len = binaryString.length;
            const bytes = new Uint8Array(len);
            for (let i = 0; i < len; i++) {
                bytes[i] = binaryString.charCodeAt(i);
            }
            // ADK typically returns 24kHz or 16kHz PCM (Int16) for Gemini Live Audio
            const int16Array = new Int16Array(bytes.buffer);
            const float32Array = new Float32Array(int16Array.length);
            for (let i = 0; i < int16Array.length; i++) {
                float32Array[i] = int16Array[i] / 32768.0;
            }

            const audioBuffer = audioContext.current.createBuffer(1, float32Array.length, 24000);
            audioBuffer.getChannelData(0).set(float32Array);

            const source = audioContext.current.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(audioContext.current.destination);

            if (nextPlayTime.current < audioContext.current.currentTime) {
                nextPlayTime.current = audioContext.current.currentTime;
            }
            source.start(nextPlayTime.current);
            nextPlayTime.current += audioBuffer.duration;
        } catch (e) {
            console.error("Error playing audio chunk", e);
        }
    };

    const toggleLiveSession = async () => {
        if (isLive) {
            // Disconnect
            if (mediaRecorder.current) mediaRecorder.current.stop();
            if (ws.current) ws.current.close();
            setIsLive(false);
            return;
        }

        try {
            // Start Live Connection
            ws.current = new WebSocket(`ws://localhost:8001/ws`);

            ws.current.onopen = () => setIsLive(true);

            ws.current.onmessage = (event) => {
                const data = JSON.parse(event.data);
                if (data.text) {
                    setMessages(prev => [...prev, { role: 'assistant', text: data.text, id: Date.now() }]);
                }
                if (data.tools) {
                    setMessages(prev => [...prev, { role: 'assistant', tools: data.tools, text: "", id: Date.now() + 1 }]);
                }
                if (data.audio) {
                    playAudioChunk(data.audio);
                }
            };

            ws.current.onclose = () => setIsLive(false);

            // Access Microphone (Requesting 16kHz for Gemini)
            const stream = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 16000, channelCount: 1 } });

            const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
            await audioCtx.audioWorklet.addModule('/pcm-recorder-processor.js');
            const source = audioCtx.createMediaStreamSource(stream);
            const workletNode = new AudioWorkletNode(audioCtx, "pcm-recorder-processor");

            workletNode.port.onmessage = (event) => {
                if (ws.current?.readyState === WebSocket.OPEN) {
                    const inputData = event.data;
                    const pcm16 = new Int16Array(inputData.length);
                    for (let i = 0; i < inputData.length; i++) {
                        pcm16[i] = inputData[i] * 0x7fff;
                    }
                    ws.current.send(pcm16.buffer);
                }
            };
            source.connect(workletNode);

            mediaRecorder.current = {
                stop: () => {
                    stream.getTracks().forEach(t => t.stop());
                    workletNode.disconnect();
                    source.disconnect();
                    if (audioCtx.state !== "closed") audioCtx.close();
                }
            };

        } catch (err) {
            console.error("Error starting live session:", err);
            alert("Could not start Live Session. Ensure mic permissions are granted and API server is running.");
        }
    };

    const handleSendText = () => {
        if (!input && !image) return;

        let msg = { role: 'user', text: input, image: preview, id: Date.now() };
        setMessages(prev => [...prev, msg]);

        if (ws.current && ws.current.readyState === WebSocket.OPEN) {
            ws.current.send(JSON.stringify({ text: input || "I have these ingredients" }));

            if (image) {
                // Read image to base64
                const reader = new FileReader();
                reader.onloadend = () => {
                    const base64String = reader.result.split(',')[1];
                    ws.current.send(JSON.stringify({ realtime_video: base64String }));
                };
                reader.readAsDataURL(image);
            }
        } else {
            setMessages(prev => [...prev, { role: 'assistant', text: "Please click 'Start Live Session' to connect via WebSocket first.", id: Date.now() + 1 }]);
        }

        setInput('');
        clearImage();
    };

    return (
        <div className="app-container">
            <header className="premium-header">
                <div className="logo"><ChefHat className="logo-icon" size={32} /><span>CookLens Live</span></div>
                <nav>
                    <button onClick={toggleLiveSession} className={`live-btn ${isLive ? 'active' : ''}`}>
                        {isLive ? <Phone className="pulsing-icon" size={18} /> : <PhoneOff size={18} />}
                        {isLive ? "End Live Session" : "Start Live Session"}
                    </button>
                </nav>
            </header>

            <main className="chat-interface">
                <div className="messages-container">
                    <AnimatePresence>
                        {messages.map((m) => (
                            <motion.div key={m.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className={`message-wrapper ${m.role}`}>
                                <div className="message-card">
                                    {m.image && <img src={m.image} alt="Upload" className="message-image" />}
                                    {m.text && <div className="message-content">{m.text}</div>}
                                    {m.tools && m.tools.length > 0 && (
                                        <div className="tool-logs">
                                            {m.tools.map((t, idx) => (
                                                <div key={idx} className="tool-badge"><Package size={14} /> {t.name} executed</div>
                                            ))}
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
                            <button className="icon-btn" onClick={() => fileInputRef.current.click()} title="Upload ingredients">
                                <Camera size={24} />
                            </button>
                            <input type="file" hidden ref={fileInputRef} onChange={handleImageChange} accept="image/*" />
                            <input value={input} onChange={(e) => setInput(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && handleSendText()} placeholder="Message CookLens / Send Image..." className="main-input" />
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

