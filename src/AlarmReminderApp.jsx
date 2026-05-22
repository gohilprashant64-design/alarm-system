import React, { useState, useEffect, useRef } from 'react';
import { 
  Clock, 
  Bell, 
  Calendar, 
  AlertTriangle, 
  Plus, 
  Trash2, 
  CheckCircle, 
  X, 
  Volume2, 
  VolumeX,
  Check,
  RotateCcw
} from 'lucide-react';

// --- HELPERS & CONSTANTS ---
const DAYS_OF_WEEK = [
  { id: 0, label: 'S', fullName: 'Sunday' },
  { id: 1, label: 'M', fullName: 'Monday' },
  { id: 2, label: 'T', fullName: 'Tuesday' },
  { id: 3, label: 'W', fullName: 'Wednesday' },
  { id: 4, label: 'T', fullName: 'Thursday' },
  { id: 5, label: 'F', fullName: 'Friday' },
  { id: 6, label: 'S', fullName: 'Saturday' },
];

const PRIORITIES = {
  low: { label: 'Low', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  medium: { label: 'Medium', color: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
  high: { label: 'High', color: 'bg-rose-500/10 text-rose-400 border-rose-500/20' },
};

export default function AlarmReminderApp() {
  // --- STATE ---
  const [activeTab, setActiveTab] = useState('alarms');
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Lists
  const [alarms, setAlarms] = useState(() => {
    const saved = localStorage.getItem('app_alarms');
    return saved ? JSON.parse(saved) : [];
  });
  const [reminders, setReminders] = useState(() => {
    const saved = localStorage.getItem('app_reminders');
    return saved ? JSON.parse(saved) : [];
  });

  // Alarm Form State
  const [alarmTime, setAlarmTime] = useState('');
  const [alarmLabel, setAlarmLabel] = useState('');
  const [alarmDays, setAlarmDays] = useState([]);

  // Reminder Form State
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderDesc, setReminderDesc] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [reminderTime, setReminderTime] = useState('');
  const [reminderPriority, setReminderPriority] = useState('medium');

  // Triggered Modal State
  const [activeTrigger, setActiveTrigger] = useState(null); // { type: 'alarm'|'reminder', data: obj }
  const [isMuted, setIsMuted] = useState(false);
  
  // Audio Ref for Browser Synth
  const audioIntervalRef = useRef(null);

  // --- LOCAL STORAGE PERSISTENCE ---
  useEffect(() => {
    localStorage.setItem('app_alarms', JSON.stringify(alarms));
  }, [alarms]);

  useEffect(() => {
    localStorage.setItem('app_reminders', JSON.stringify(reminders));
  }, [reminders]);

  // --- SYNTHESIZE BEEP AUDIO VIA WEB AUDIO API ---
  const playBeep = () => {
    if (isMuted) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime); // A5 note
      
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch (e) {
      console.error("Audio Context playback failed", e);
    }
  };

  // Start looping sound when trigger modal opens
  useEffect(() => {
    if (activeTrigger) {
      playBeep(); 
      audioIntervalRef.current = setInterval(playBeep, 1000);
    } else {
      if (audioIntervalRef.current) {
        clearInterval(audioIntervalRef.current);
      }
    }
    return () => {
      if (audioIntervalRef.current) clearInterval(audioIntervalRef.current);
    };
  }, [activeTrigger, isMuted]);

  // --- GLOBAL HEARTBEAT INTERVAL (1 SECOND) ---
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now);

      const currentHHMM = now.toTimeString().slice(0, 5); // "HH:MM"
      const currentDayIdx = now.getDay();
      const currentDateString = now.toISOString().split('T')[0]; // "YYYY-MM-DD"

      // 1. Check Alarms
      alarms.forEach(alarm => {
        if (alarm.isActive && alarm.time === currentHHMM) {
          // If custom days set, it must match current day. If no days set, triggers daily.
          const dayMatches = alarm.days.length === 0 || alarm.days.includes(currentDayIdx);
          
          // Check to prevent re-triggering within the same minute window
          if (dayMatches && alarm.lastTriggeredDate !== currentDateString) {
            setActiveTrigger({ type: 'alarm', item: alarm });
            // Mark as triggered for today
            setAlarms(prev => prev.map(a => a.id === alarm.id ? { ...a, lastTriggeredDate: currentDateString } : a));
          }
        }
      });

      // 2. Check Reminders
      reminders.forEach(reminder => {
        if (!reminder.completed && reminder.date === currentDateString && reminder.time === currentHHMM) {
          if (!activeTrigger || activeTrigger.item.id !== reminder.id) {
            setActiveTrigger({ type: 'reminder', item: reminder });
            // Auto-complete or mark to prevent multi-triggers
            setReminders(prev => prev.map(r => r.id === reminder.id ? { ...r, completed: true } : r));
          }
        }
      });

    }, 1000);

    return () => clearInterval(timer);
  }, [alarms, reminders, activeTrigger]);

  // --- ALARM HANDLERS ---
  const handleAddAlarm = (e) => {
    e.preventDefault();
    if (!alarmTime) return alert("Please select a valid time.");

    const newAlarm = {
      id: crypto.randomUUID(),
      time: alarmTime,
      label: alarmLabel.trim() || 'Alarm',
      days: alarmDays,
      isActive: true,
      lastTriggeredDate: null
    };

    setAlarms([newAlarm, ...alarms]);
    setAlarmTime('');
    setAlarmLabel('');
    setAlarmDays([]);
  };

  const toggleAlarmDays = (dayId) => {
    setAlarmDays(prev => 
      prev.includes(dayId) ? prev.filter(d => d !== dayId) : [...prev, dayId]
    );
  };

  const toggleAlarmActive = (id) => {
    setAlarms(prev => prev.map(a => a.id === id ? { ...a, isActive: !a.isActive, lastTriggeredDate: null } : a));
  };

  const handleDeleteAlarm = (id) => {
    setAlarms(prev => prev.filter(a => a.id !== id));
  };

  // --- REMINDER HANDLERS ---
  const handleAddReminder = (e) => {
    e.preventDefault();
    if (!reminderTitle.trim()) return alert("Please provide a title.");
    if (!reminderDate || !reminderTime) return alert("Please set a complete date and time.");

    // Validate past dates
    const targetDateTime = new Date(`${reminderDate}T${reminderTime}`);
    if (targetDateTime < new Date()) {
      return alert("You cannot set a reminder for a time in the past!");
    }

    const newReminder = {
      id: crypto.randomUUID(),
      title: reminderTitle.trim(),
      description: reminderDesc.trim(),
      date: reminderDate,
      time: reminderTime,
      priority: reminderPriority,
      completed: false
    };

    setReminders([newReminder, ...reminders]);
    setReminderTitle('');
    setReminderDesc('');
    setReminderDate('');
    setReminderTime('');
    setReminderPriority('medium');
  };

  const toggleReminderComplete = (id) => {
    setReminders(prev => prev.map(r => r.id === id ? { ...r, completed: !r.completed } : r));
  };

  const handleDeleteReminder = (id) => {
    setReminders(prev => prev.filter(r => r.id !== id));
  };

  // --- DISMISS & SNOOZE CONTROLS ---
  const handleDismiss = () => {
    setActiveTrigger(null);
  };

  const handleSnooze = () => {
    if (!activeTrigger) return;
    
    const snoozeMinutes = 5;
    const now = new Date();
    const snoozedTime = new Date(now.getTime() + snoozeMinutes * 60000);
    const snoozedHHMM = snoozedTime.toTimeString().slice(0, 5);

    if (activeTrigger.type === 'alarm') {
      const updatedAlarm = {
        ...activeTrigger.item,
        id: crypto.randomUUID(), // New temporary unique ID
        time: snoozedHHMM,
        label: `${activeTrigger.item.label} (Snoozed)`,
        days: [], // Trigger next occurrence regardless of target days
        lastTriggeredDate: null
      };
      setAlarms([updatedAlarm, ...alarms]);
    } else {
      // Snooze Reminder
      const snoozedDate = snoozedTime.toISOString().split('T')[0];
      const updatedReminder = {
        ...activeTrigger.item,
        id: crypto.randomUUID(),
        date: snoozedDate,
        time: snoozedHHMM,
        title: `${activeTrigger.item.title} (Snoozed)`,
        completed: false
      };
      setReminders([updatedReminder, ...reminders]);
    }

    setActiveTrigger(null);
  };

  // --- LIVE REMINDER COUNTDOWN CALCULATION ---
  const getCountdownText = (item) => {
    if (item.completed) return 'Completed';
    const target = new Date(`${item.date}T${item.time}`);
    const diff = target - currentTime;

    if (diff <= 0) return 'Overdue / Due Now';

    const mins = Math.floor((diff / 1000 / 60) % 60);
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    let parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    parts.push(`${mins}m`);

    return `${parts.join(' ')} left`;
  };

  // Sort reminders chronologically (Active first, then past/completed)
  const sortedReminders = [...reminders].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return new Date(`${a.date}T${a.time}`) - new Date(`${b.date}T${b.time}`);
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 font-sans antialiased selection:bg-indigo-500/30">
      
      {/* --- DASHBOARD HEADER & DIGITAL CLOCK --- */}
      <header className="border-b border-slate-900 bg-slate-900/40 backdrop-blur-md sticky top-0 z-40 px-4 py-6">
        <div className="max-w-4xl mx-auto flex flex-col items-center justify-center text-center">
          <div className="text-sm font-medium tracking-widest text-indigo-400 uppercase mb-1">
            {currentTime.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
          <h1 className="text-5xl md:text-6xl font-black tracking-tight font-mono bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
            {currentTime.toLocaleTimeString()}
          </h1>
        </div>
      </header>

      {/* --- MAIN CONTENT CONTAINER --- */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        
        {/* --- NAVIGATION TABS --- */}
        <div className="flex space-x-2 bg-slate-900 p-1 rounded-xl mb-8 max-w-xs mx-auto border border-slate-800/60">
          <button
            onClick={() => setActiveTab('alarms')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 ${
              activeTab === 'alarms' 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/10' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Clock className="w-4 h-4" />
            Alarms
          </button>
          <button
            onClick={() => setActiveTab('reminders')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 ${
              activeTab === 'reminders' 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/10' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Reminders
          </button>
        </div>

        {/* --- TAB PANEL: ALARMS --- */}
        {activeTab === 'alarms' && (
          <div className="grid md:grid-cols-3 gap-8 items-start">
            
            {/* Create Form */}
            <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-5 md:col-span-1">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2 text-indigo-400">
                <Plus className="w-5 h-5" /> New Alarm
              </h2>
              <form onSubmit={handleAddAlarm} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Time</label>
                  <input 
                    type="time" 
                    value={alarmTime}
                    onChange={(e) => setAlarmTime(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 focus:outline-none focus:border-indigo-500 text-white scheme-dark transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Label</label>
                  <input 
                    type="text" 
                    placeholder="e.g., Rise and Shine"
                    value={alarmLabel}
                    onChange={(e) => setAlarmLabel(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 focus:outline-none focus:border-indigo-500 text-white placeholder:text-slate-600 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Repeat Days <span className="text-slate-600">(None = Daily)</span></label>
                  <div className="flex justify-between gap-1">
                    {DAYS_OF_WEEK.map(day => {
                      const isSelected = alarmDays.includes(day.id);
                      return (
                        <button
                          key={day.id}
                          type="button"
                          onClick={() => toggleAlarmDays(day.id)}
                          className={`w-8 h-8 rounded-lg text-xs font-bold transition-all flex items-center justify-center border ${
                            isSelected 
                              ? 'bg-indigo-500 border-indigo-400 text-white' 
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                          }`}
                          title={day.fullName}
                        >
                          {day.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button 
                  type="submit" 
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 rounded-xl transition-colors mt-2 shadow-lg shadow-indigo-600/10"
                >
                  Set Alarm
                </button>
              </form>
            </div>

            {/* List Panel */}
            <div className="md:col-span-2 space-y-3">
              {alarms.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-slate-800 rounded-2xl text-slate-500">
                  <Bell className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  No alarms configured.
                </div>
              ) : (
                alarms.map(alarm => (
                  <div 
                    key={alarm.id} 
                    className={`p-4 rounded-2xl bg-slate-900/30 border transition-all duration-300 flex items-center justify-between ${
                      alarm.isActive ? 'border-slate-800/80 hover:border-indigo-500/30' : 'border-slate-900 opacity-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-mono font-bold tracking-tight">{alarm.time}</span>
                        <span className="text-sm text-slate-400 font-medium">{alarm.label}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {alarm.days.length === 0 
                          ? 'Everyday' 
                          : alarm.days.map(d => DAYS_OF_WEEK.find(day => day.id === d)?.fullName).join(', ')
                        }
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-4">
                      {/* Toggle Switch */}
                      <button
                        type="button"
                        onClick={() => toggleAlarmActive(alarm.id)}
                        className={`w-11 h-6 rounded-full p-0.5 transition-colors duration-200 focus:outline-none ${
                          alarm.isActive ? 'bg-indigo-600' : 'bg-slate-800'
                        }`}
                      >
                        <div className={`bg-white w-5 h-5 rounded-full shadow-md transform duration-200 ease-in-out ${
                          alarm.isActive ? 'translate-x-5' : 'translate-x-0'
                        }`} />
                      </button>
                      
                      {/* Delete */}
                      <button 
                        onClick={() => handleDeleteAlarm(alarm.id)}
                        className="text-slate-600 hover:text-rose-400 p-1.5 rounded-lg hover:bg-slate-900 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* --- TAB PANEL: REMINDERS --- */}
        {activeTab === 'reminders' && (
          <div className="grid md:grid-cols-3 gap-8 items-start">
            
            {/* Create Form */}
            <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-5 md:col-span-1">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2 text-indigo-400">
                <Plus className="w-5 h-5" /> New Reminder
              </h2>
              <form onSubmit={handleAddReminder} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Title</label>
                  <input 
                    type="text" 
                    placeholder="What needs doing?"
                    value={reminderTitle}
                    onChange={(e) => setReminderTitle(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 focus:outline-none focus:border-indigo-500 text-white placeholder:text-slate-600 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Description <span className="text-slate-600">(Optional)</span></label>
                  <textarea 
                    placeholder="Add details..."
                    value={reminderDesc}
                    onChange={(e) => setReminderDesc(e.target.value)}
                    rows={2}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 text-white placeholder:text-slate-600 transition-colors resize-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Date</label>
                    <input 
                      type="date" 
                      value={reminderDate}
                      onChange={(e) => setReminderDate(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 focus:outline-none focus:border-indigo-500 text-xs text-white scheme-dark transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Time</label>
                    <input 
                      type="time" 
                      value={reminderTime}
                      onChange={(e) => setReminderTime(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 focus:outline-none focus:border-indigo-500 text-xs text-white scheme-dark transition-colors"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Priority</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {Object.keys(PRIORITIES).map(pKey => (
                      <button
                        key={pKey}
                        type="button"
                        onClick={() => setReminderPriority(pKey)}
                        className={`py-1.5 text-xs font-medium border rounded-lg capitalize transition-all ${
                          reminderPriority === pKey 
                            ? 'bg-slate-800 border-indigo-500 text-white shadow-sm' 
                            : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700'
                        }`}
                      >
                        {pKey}
                      </button>
                    ))}
                  </div>
                </div>
                <button 
                  type="submit" 
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 rounded-xl transition-colors mt-2 shadow-lg shadow-indigo-600/10"
                >
                  Save Reminder
                </button>
              </form>
            </div>

            {/* List Panel */}
            <div className="md:col-span-2 space-y-3">
              {sortedReminders.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-slate-800 rounded-2xl text-slate-500">
                  <Calendar className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  No reminders scheduled.
                </div>
              ) : (
                sortedReminders.map(rem => (
                  <div 
                    key={rem.id}
                    className={`p-4 rounded-2xl border bg-slate-900/20 flex gap-3 items-start justify-between transition-all duration-200 ${
                      rem.completed 
                        ? 'border-slate-900 opacity-40' 
                        : 'border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex gap-3 items-start flex-1">
                      {/* Checkbox button */}
                      <button
                        type="button"
                        onClick={() => toggleReminderComplete(rem.id)}
                        className={`mt-1 w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
                          rem.completed 
                            ? 'bg-indigo-600 border-indigo-500 text-white' 
                            : 'border-slate-700 hover:border-indigo-500 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </button>

                      <div className="space-y-0.5 flex-1 break-words min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className={`font-semibold text-slate-200 ${rem.completed ? 'line-through text-slate-500' : ''}`}>
                            {rem.title}
                          </h3>
                          <span className={`text-[10px] px-2 py-0.5 font-bold tracking-wide uppercase border rounded-md ${PRIORITIES[rem.priority].color}`}>
                            {rem.priority}
                          </span>
                        </div>
                        {rem.description && (
                          <p className="text-sm text-slate-400 whitespace-pre-wrap">{rem.description}</p>
                        )}
                        <div className="flex items-center gap-3 text-xs text-slate-500 pt-1 font-medium">
                          <span>{new Date(`${rem.date}T${rem.time}`).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit'})}</span>
                          <span>•</span>
                          <span className={rem.completed ? 'text-slate-600' : 'text-indigo-400 font-mono font-semibold'}>
                            {getCountdownText(rem)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button 
                      onClick={() => handleDeleteReminder(rem.id)}
                      className="text-slate-600 hover:text-rose-400 p-1.5 rounded-lg hover:bg-slate-900 transition-colors self-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      {/* --- REAL-TIME ALERT INTERRUPT MODAL --- */}
      {activeTrigger && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xl z-50 flex items-center justify-center p-4 transition-opacity duration-300">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 relative overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            
            {/* Ambient pulsed visual warning */}
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-indigo-500 via-rose-500 to-indigo-500 animate-pulse" />
            
            {/* Audio Toggle Top-Right Corner */}
            <button
              onClick={() => setIsMuted(!isMuted)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-200 bg-slate-950 border border-slate-800 rounded-xl transition-colors"
              title={isMuted ? "Unmute Alert" : "Mute Alert"}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>

            <div className="text-center mt-4">
              <div className="inline-flex p-4 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded-full animate-bounce mb-4">
                <AlertTriangle className="w-8 h-8" />
              </div>
              
              <h2 className="text-2xl font-black text-white tracking-tight">
                {activeTrigger.type === 'alarm' ? 'Alarm Alert!' : 'Reminder Due!'}
              </h2>
              
              <p className="text-slate-400 text-sm mt-1 max-w-xs mx-auto">
                Triggered exactly at {currentTime.toLocaleTimeString(undefined, {hour: '2-digit', minute:'2-digit'})}
              </p>

              <div className="my-6 p-4 bg-slate-950 rounded-xl border border-slate-800 max-w-sm mx-auto">
                <div className="font-mono text-3xl font-extrabold text-indigo-400">
                  {activeTrigger.type === 'alarm' ? activeTrigger.item.time : activeTrigger.item.time}
                </div>
                <div className="text-base font-semibold text-slate-200 mt-1 truncate">
                  {activeTrigger.type === 'alarm' ? activeTrigger.item.label : activeTrigger.item.title}
                </div>
                {activeTrigger.type === 'reminder' && activeTrigger.item.description && (
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{activeTrigger.item.description}</p>
                )}
              </div>

              {/* Interaction Buttons */}
              <div className="grid grid-cols-2 gap-3 mt-6">
                <button
                  onClick={handleSnooze}
                  className="flex items-center justify-center gap-2 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 font-semibold py-3 rounded-xl transition-all active:scale-[0.98]"
                >
                  <RotateCcw className="w-4 h-4" />
                  Snooze 5m
                </button>
                <button
                  onClick={handleDismiss}
                  className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3 rounded-xl shadow-lg shadow-indigo-600/20 transition-all active:scale-[0.98]"
                >
                  <CheckCircle className="w-4 h-4" />
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}