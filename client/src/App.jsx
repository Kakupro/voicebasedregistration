import React, { useState, useEffect, useRef } from 'react';
import { Mic, User, Phone, ShoppingBag, MapPin, Mail, Globe, CheckCircle, RefreshCw, Volume2, ShieldCheck, ChevronRight, Database, BrainCircuit, Play, StopCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import './App.css';

const FORM_FIELDS = [
    { id: 'preferred_language', label: 'Language', question: "Hello, welcome to registration. Which language do you prefer: Hindi, English, or Hinglish?", icon: <Globe size={20} /> },
    { id: 'owner_name', label: 'Owner Name', question: "Okay. Please tell me your full name.", icon: <User size={20} /> },
    { id: 'shop_name', label: 'Shop Name', question: "Great. What is the name of your shop?", icon: <ShoppingBag size={20} /> },
    { id: 'mobile_number', label: 'Mobile Number', question: "Got it. What is your 10-digit mobile number?", icon: <Phone size={20} /> },
    { id: 'email', label: 'Email', question: "Understood. And your email address?", icon: <Mail size={20} /> },
    { id: 'address', label: 'Address', question: "Where is your business located?", icon: <MapPin size={20} /> },
    { id: 'pincode', label: 'Pincode', question: "Finally, what is your area pincode?", icon: <MapPin size={20} /> }
];

const App = () => {
    const [step, setStep] = useState(-1); // -1: Intro, 0-6: Fields, 7: Review
    const [formData, setFormData] = useState({
        owner_name: '', mobile_number: '', email: '', shop_name: '', address: '', pincode: '', preferred_language: ''
    });
    const [trainingData, setTrainingData] = useState([]);
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [notification, setNotification] = useState(null);
    const [isSaved, setIsSaved] = useState(false);

    const recognitionRef = useRef(null);
    const synthesisRef = useRef(window.speechSynthesis);
    const silenceTimer = useRef(null);

    useEffect(() => {
        fetch('http://localhost:5000/api/get-training-dataset')
            .then(res => res.json())
            .then(data => setTrainingData(data))
            .catch(err => console.error("Dataset load error", err));

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
            recognitionRef.current = new SpeechRecognition();
            recognitionRef.current.continuous = true;
            recognitionRef.current.interimResults = true;
            recognitionRef.current.lang = 'en-IN';

            recognitionRef.current.onresult = (event) => {
                let currentTranscript = '';
                for (let i = event.resultIndex; i < event.results.length; i++) {
                    currentTranscript += event.results[i][0].transcript;
                }
                setTranscript(currentTranscript);

                // AUTO-SUBMIT: When user stops speaking for 2 seconds
                if (silenceTimer.current) clearTimeout(silenceTimer.current);
                silenceTimer.current = setTimeout(() => {
                    if (currentTranscript.trim()) {
                        setIsListening(false);
                        recognitionRef.current?.stop();
                        processStep(currentTranscript);
                    }
                }, 2200);
            };

            recognitionRef.current.onstart = () => setIsListening(true);
            recognitionRef.current.onend = () => setIsListening(false);
        }
    }, [step]); // Re-bind on step change to capture scope

    const speak = (text, callback) => {
        synthesisRef.current.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.pitch = 1;
        const voices = synthesisRef.current.getVoices();
        utterance.voice = voices.find(v => v.name.includes('Google') || v.name.includes('Female')) || voices[0];

        utterance.onend = () => {
            if (callback) callback();
        };

        synthesisRef.current.speak(utterance);
    };

    const startAgent = () => {
        setStep(0);
        speak(FORM_FIELDS[0].question, () => {
            recognitionRef.current?.start();
        });
    };

    const processStep = async (voiceInput) => {
        if (!voiceInput || step < 0 || step > 6) return;

        setIsProcessing(true);
        const currentField = FORM_FIELDS[step].id;

        try {
            const response = await fetch('http://localhost:5000/api/process-individual-field', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    transcript: voiceInput,
                    field: currentField,
                    language: formData.preferred_language || 'english'
                }),
            });

            const data = await response.json();
            if (data.extractedValue) {
                setFormData(prev => ({ ...prev, [currentField]: data.extractedValue }));
                setTranscript('');

                if (step < 6) {
                    const nextIdx = step + 1;
                    setStep(nextIdx);
                    speak(FORM_FIELDS[nextIdx].question, () => {
                        recognitionRef.current?.start();
                    });
                } else {
                    setStep(7);
                    speak("Thank you. I have filled the form properly. You can now save it.");
                }
            } else {
                speak("I didn't quite get that. Can you repeat?", () => {
                    recognitionRef.current?.start();
                });
            }
        } catch (err) {
            console.error("Fetch error", err);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleSave = async () => {
        try {
            const response = await fetch('http://localhost:5000/api/save-registration', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });
            if (response.ok) {
                setIsSaved(true);
                setNotification({ type: 'success', message: 'Registration Saved Successfully!' });
            }
        } catch (err) {
            setNotification({ type: 'error', message: 'Save error' });
        }
    };

    return (
        <div className="min-h-screen">
            <div className="max-w-6xl mx-auto px-6 py-12">

                <header className="flex justify-between items-center mb-16 px-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg">
                            <ShieldCheck className="text-white" size={28} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-black text-slate-900 tracking-tight">VoiceBridge AI</h1>
                            <p className="text-sm font-medium text-slate-500 flex items-center gap-2">
                                <div className="w-2 h-2 bg-emerald-500 rounded-full"></div> Local Privacy Node 1
                            </p>
                        </div>
                    </div>
                    <div className="hidden lg:flex items-center gap-10">
                        <div className="flex flex-col text-right">
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">Processing Model</span>
                            <span className="text-sm font-bold text-slate-700">Llama 3 (Meta)</span>
                        </div>
                    </div>
                </header>

                <div className="grid lg:grid-cols-12 gap-12">

                    {/* LEFT: INTELLIGENT AGENT */}
                    <div className="lg:col-span-7">
                        <div className="bg-white border border-slate-200 rounded-[2.5rem] p-12 transition-all shadow-xl">

                            {step === -1 ? (
                                <div className="text-center py-6">
                                    <div className="w-24 h-24 bg-blue-50 rounded-full mx-auto flex items-center justify-center mb-12">
                                        <Mic className="text-blue-600" size={40} />
                                    </div>
                                    <h2 className="text-5xl font-black text-slate-900 mb-6 tracking-tighter">Automated Voice Agent</h2>
                                    <p className="text-slate-500 text-lg mb-12 max-w-sm mx-auto leading-relaxed">
                                        I will ask you questions and fill your registration form automatically. No typing required.
                                    </p>
                                    <button onClick={startAgent} className="btn-start flex items-center gap-3 mx-auto">
                                        <Play size={20} fill="white" /> Start My Registration
                                    </button>
                                </div>
                            ) : step === 7 ? (
                                <div className="text-center py-6">
                                    <div className="w-20 h-20 bg-emerald-50 rounded-full mx-auto flex items-center justify-center mb-8">
                                        <CheckCircle className="text-emerald-600" size={48} />
                                    </div>
                                    <h2 className="text-4xl font-black text-slate-900 mb-4">Done & Dusted!</h2>
                                    <p className="text-slate-500 text-lg mb-12 leading-relaxed">Everything looks perfect. I've extracted all your details.</p>
                                    <button
                                        onClick={handleSave}
                                        disabled={isSaved}
                                        className={`w-full py-5 rounded-2xl font-bold text-xl transition-all shadow-lg ${isSaved ? 'bg-emerald-600 text-white cursor-default' : 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200'}`}
                                    >
                                        {isSaved ? "Saved to Database ✓" : "Commit to Database"}
                                    </button>
                                    {isSaved && <button onClick={() => window.location.reload()} className="mt-8 text-blue-600 font-bold hover:underline">Start New Registration</button>}
                                </div>
                            ) : (
                                <div className="space-y-12">
                                    <div className="flex items-center gap-6">
                                        <span className="text-xs font-black text-blue-600 uppercase tracking-widest bg-blue-50 px-4 py-1.5 rounded-full">Phase {step + 1} of 7</span>
                                        <div className="h-1.5 flex-1 bg-slate-100 rounded-full overflow-hidden">
                                            <motion.div initial={{ width: 0 }} animate={{ width: `${((step + 1) / 7) * 100}%` }} className="h-full bg-blue-600 shadow-[0_0_15px_rgba(37,99,235,0.4)]" />
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                            System Question
                                        </h3>
                                        <p className="text-4xl font-bold text-slate-900 leading-[1.1] tracking-tight">{FORM_FIELDS[step].question}</p>
                                    </div>

                                    <div className={`relative min-h-[220px] rounded-[2rem] p-10 flex flex-col items-center justify-center transition-all duration-500 ${isListening ? 'bg-blue-600 shadow-2xl shadow-blue-200 border-transparent' : 'bg-slate-50 border border-slate-100'}`}>

                                        {isListening ? (
                                            <div className="wave-container wave-active mb-8">
                                                {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
                                                    <div key={i} className="wave-bar" style={{ background: 'white', animationDelay: `${i * 0.1}s` }}></div>
                                                ))}
                                            </div>
                                        ) : (
                                            <Volume2 className="text-slate-300 mb-6" size={48} />
                                        )}

                                        {transcript ? (
                                            <p className={`text-2xl text-center font-bold tracking-tight italic ${isListening ? 'text-white' : 'text-slate-700'}`}>"{transcript}"</p>
                                        ) : (
                                            <p className="text-slate-400 text-lg font-medium text-center">
                                                {isListening ? "I'm listening to you..." : "Waiting for your answer..."}
                                            </p>
                                        )}

                                        <AnimatePresence>
                                            {isProcessing && (
                                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-white/10 backdrop-blur-sm rounded-[2rem] flex items-center justify-center z-10">
                                                    <div className="flex flex-col items-center gap-4">
                                                        <RefreshCw size={48} className="animate-spin text-blue-600" />
                                                        <span className="font-bold text-slate-800">Processing with Llama AI...</span>
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                    <div className="flex justify-center">
                                        <div className="px-5 py-2.5 bg-slate-100 rounded-full text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                                            <div className={`w-2 h-2 rounded-full ${isListening ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></div>
                                            {isListening ? "Automatic Detection Active" : "Waiting for Audio"}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <AnimatePresence>
                            {notification && (
                                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-8 p-6 bg-slate-900 text-white rounded-3xl flex items-center gap-3 shadow-xl">
                                    <CheckCircle size={20} className="text-emerald-400" />
                                    <span className="font-bold">{notification.message}</span>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* RIGHT: LIVE PREVIEW & DATASET */}
                    <div className="lg:col-span-5 space-y-8">
                        <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl">
                            <div className="flex items-center justify-between mb-8">
                                <h2 className="text-xl font-bold flex items-center gap-3 text-slate-900">
                                    <BrainCircuit className="text-blue-600" size={24} /> Intelligent Data Preview
                                </h2>
                            </div>

                            <div className="space-y-4">
                                {FORM_FIELDS.map((f, idx) => (
                                    <div key={f.id} className={`p-5 rounded-2xl border transition-all duration-300 ${step === idx ? 'bg-blue-50 border-blue-200' : 'bg-slate-50 border-slate-100'}`}>
                                        <div className="flex items-start gap-4">
                                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${formData[f.id] ? 'bg-blue-600 text-white shadow-lg' : 'bg-white text-slate-300 border border-slate-100'}`}>
                                                {f.icon}
                                            </div>
                                            <div className="flex-1 min-w-0 pt-0.5">
                                                <p className="text-[10px] uppercase font-black text-slate-400 mb-1.5 tracking-widest">{f.label}</p>
                                                <p className={`font-bold text-base truncate ${formData[f.id] ? 'text-slate-900' : 'text-slate-300 italic'}`}>
                                                    {formData[f.id] || "Waiting for entry..."}
                                                </p>
                                            </div>
                                            {formData[f.id] && <CheckCircle className="text-emerald-500 mt-1" size={18} fill="#ecfdf5" />}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="p-8 bg-blue-50 rounded-[2.5rem] border border-blue-100">
                            <div className="flex items-center gap-2 mb-6 text-[10px] font-black text-blue-600 uppercase tracking-widest">
                                <Database size={14} /> Training Dataset Base
                            </div>
                            <div className="grid grid-cols-1 gap-3 max-h-60 overflow-y-auto pr-2 custom-scroll">
                                {trainingData.slice(0, 6).map((d, i) => (
                                    <div key={i} className="bg-white p-4 rounded-2xl border border-blue-100/50 shadow-sm">
                                        <span className="text-[9px] uppercase font-black text-slate-400 block mb-2">{d.field} Pattern</span>
                                        <span className="text-slate-700 text-xs block font-bold leading-relaxed mb-1 italic">"{d.input}"</span>
                                        <span className="text-blue-600 text-[11px] font-black uppercase tracking-tighter block mt-2 pt-2 border-t border-slate-50"> Extraction: {d.output}</span>
                                    </div>
                                ))}
                            </div>
                            <p className="mt-6 text-[10px] text-slate-400 font-bold uppercase text-center tracking-tighter">Powered by Llama 3 • 100% Local Privacy</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default App;
