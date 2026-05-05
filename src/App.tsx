/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, useEffect } from "react";
import { Plus, Clock, Trash2, CheckCircle2, Circle, Calendar, Sparkles, Loader2, Download, FileSpreadsheet, FileText, CalendarRange, Save, History, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { TimelineItem } from "./types";
import { groupItemsByTime, formatRelativeTime } from "./utils/timeUtils";
import { suggestTimeForTask } from "./services/geminiService";

export default function App() {
  const [currentUser, setCurrentUser] = useState<"Dad" | "Mom" | "Kid">("Dad");
  const [activities, setActivities] = useState<any[]>(() => {
    const saved = localStorage.getItem("chronos_activities");
    return saved ? JSON.parse(saved) : [];
  });

  const addLog = (action: string, details: string) => {
    const newLog = {
      id: crypto.randomUUID(),
      user: currentUser,
      action,
      details,
      timestamp: new Date().toISOString()
    };
    setActivities(prev => [newLog, ...prev].slice(0, 100)); // Keep last 100 activities
  };

  const [items, setItems] = useState<TimelineItem[]>(() => {
    const saved = localStorage.getItem("chronos_items");
    if (saved) {
      try {
        return JSON.parse(saved).map((i: any) => ({
          ...i,
          timestamp: new Date(i.timestamp)
        }));
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  const [history, setHistory] = useState<any[]>(() => {
    const saved = localStorage.getItem("chronos_history");
    return saved ? JSON.parse(saved) : [];
  });

  const [newTitle, setNewTitle] = useState("");
  const [newTime, setNewTime] = useState("");
  const [newIsCompleted, setNewIsCompleted] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editTime, setEditTime] = useState("");

  const PRESETS = [
    { title: "✍️ 寫作業", offset: 30, label: "學習" },
    { title: "📖 複習功課", offset: 60, label: "學習" },
    { title: "🔍 預習功課", offset: 120, label: "學習" },
    { title: "🎨 休閒電視時間", offset: 180, label: "放鬆" },
    { title: "🌙 上床睡覺", offset: 360, label: "休息" },
    { title: "🏀 運動時間", offset: 60, label: "健康" },
  ];

  const adjustTime = (minutes: number, isEdit: boolean = false) => {
    const target = isEdit ? editTime : newTime;
    if (!target) return;
    const d = new Date(target);
    d.setMinutes(d.getMinutes() + minutes);
    
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    const formatted = `${year}-${month}-${day}T${hours}:${mins}`;

    if (isEdit) {
      setEditTime(formatted);
      if (editingId) {
        setItems(prev => prev.map(i => {
          if (i.id === editingId) {
            addLog("調整時間", `將「${i.title}」時間異動為 ${new Date(formatted).toLocaleTimeString('zh-TW')}`);
            return { ...i, timestamp: new Date(formatted) };
          }
          return i;
        }));
      }
    } else {
      setNewTime(formatted);
    }
  };

  const startEditing = (item: TimelineItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    const d = item.timestamp;
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    setEditTime(`${year}-${month}-${day}T${hours}:${mins}`);
  };

  const handleEditTitleChange = (val: string) => {
    setEditTitle(val);
    if (editingId) {
      setItems(prev => prev.map(i => {
        if (i.id === editingId) {
          addLog("修改名稱", `將行程改名為「${val}」`);
          return { ...i, title: val };
        }
        return i;
      }));
    }
  };

  const handleEditTimeChange = (val: string) => {
    setEditTime(val);
    if (editingId && val) {
      setItems(prev => prev.map(i => {
        if (i.id === editingId) {
          addLog("手動改時", `更改了「${i.title}」的時間`);
          return { ...i, timestamp: new Date(val) };
        }
        return i;
      }));
    }
  };

  const usePreset = (preset: typeof PRESETS[0]) => {
    const time = new Date();
    time.setMinutes(time.getMinutes() + preset.offset);
    formatAndSetTime(time);
    setNewTitle(preset.title);
  };

  const handleAiSuggest = async () => {
    if (!newTitle.trim()) return;
    setIsAiLoading(true);
    const suggestedDate = await suggestTimeForTask(newTitle);
    if (suggestedDate) {
      formatAndSetTime(suggestedDate);
    }
    setIsAiLoading(false);
  };

  const formatAndSetTime = (time: Date) => {
    const year = time.getFullYear();
    const month = String(time.getMonth() + 1).padStart(2, '0');
    const day = String(time.getDate()).padStart(2, '0');
    const hours = String(time.getHours()).padStart(2, '0');
    const minutes = String(time.getMinutes()).padStart(2, '0');
    setNewTime(`${year}-${month}-${day}T${hours}:${minutes}`);
  };

  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importText, setImportText] = useState("");

  const bulkImport = () => {
    try {
      const data = JSON.parse(importText);
      if (!Array.isArray(data)) return;

      const newItems: TimelineItem[] = data.map((d: any) => {
        let date = new Date(d.time);
        // If it's just HH:mm, set to today
        if (d.time.length <= 5) {
          const [h, m] = d.time.split(":");
          date = new Date();
          date.setHours(parseInt(h), parseInt(m), 0, 0);
        }

        return {
          id: crypto.randomUUID(),
          title: d.title || "未命名行程",
          timestamp: date,
          completed: false
        };
      });

      setItems([...items, ...newItems]);
      setImportText("");
      setIsImportOpen(false);
    } catch (e) {
      alert("格式錯誤，請使用 JSON 格式。範例：[{\"title\":\"數學\",\"time\":\"09:00\"}]");
    }
  };

  const exportToCSV = () => {
    const headers = ["任務標題", "日期時間", "狀態"];
    const sortedItems = [...items].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    
    const rows = sortedItems.map(i => [
      `"${i.title.replace(/"/g, '""')}"`,
      `"${i.timestamp.toLocaleString('zh-TW')}"`,
      i.completed ? "已完成" : "未完成"
    ]);
    
    const csvContent = [headers, ...rows]
      .map(e => e.join(","))
      .join("\n");
    
    downloadFile(csvContent, `chronos_schedule_${new Date().toISOString().slice(0,10)}.csv`, "text/csv;charset=utf-8;");
  };

  const exportToMarkdown = () => {
    let md = "# Chronos 行程表\n\n";
    md += "| 狀態 | 行程內容 | 時間 |\n";
    md += "| :--- | :--- | :--- |\n";
    
    items.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()).forEach(i => {
      const status = i.completed ? "✅" : "⏳";
      md += `| ${status} | ${i.title} | ${i.timestamp.toLocaleString('zh-TW')} |\n`;
    });

    downloadFile(md, "chronos_schedule.md", "text/markdown;charset=utf-8;");
  };

  const exportToICS = () => {
    let ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Chronos//Schedule//EN"
    ];

    items.forEach(i => {
      const start = i.timestamp;
      const end = new Date(start.getTime() + 60 * 60 * 1000); // 預設 1 小時
      
      const format = (date: Date) => date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
      
      ics.push("BEGIN:VEVENT");
      ics.push(`SUMMARY:${i.title}`);
      ics.push(`DTSTART:${format(start)}`);
      ics.push(`DTEND:${format(end)}`);
      ics.push(`UID:${i.id}@chronos.app`);
      ics.push(`STATUS:${i.completed ? "CONFIRMED" : "TENTATIVE"}`);
      ics.push("END:VEVENT");
    });

    ics.push("END:VCALENDAR");
    
    downloadFile(ics.join("\r\n"), "chronos_schedule.ics", "text/calendar;charset=utf-8;");
  };

  const downloadFile = (content: string, fileName: string, contentType: string) => {
    const blob = new Blob(["\ufeff" + content], { type: contentType }); // \ufeff for Excel UTF-8 support
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", fileName);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const [isExportOpen, setIsExportOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem("chronos_items", JSON.stringify(items));
    localStorage.setItem("chronos_history", JSON.stringify(history));
    localStorage.setItem("chronos_activities", JSON.stringify(activities));
  }, [items, history, activities]);

  // Daily auto-archive at midnight logic (Check on mount and periodically)
  useEffect(() => {
    const archiveIfNeeded = () => {
      const lastArchive = localStorage.getItem("chronos_last_archive");
      const today = new Date().toDateString();

      // If it's a new day and there were items
      if (lastArchive && lastArchive !== today && items.length > 0) {
        const yesterday = lastArchive;
        const dailyStats = {
          date: yesterday,
          total: items.length,
          completed: items.filter(i => i.completed).length,
          items: items.map(i => ({ title: i.title, completed: i.completed }))
        };

        setHistory(prev => [dailyStats, ...prev].slice(0, 30));
        setItems([]);
        localStorage.setItem("chronos_last_archive", today);
      } else if (!lastArchive) {
        localStorage.setItem("chronos_last_archive", today);
      }
    };

    archiveIfNeeded();
    const interval = setInterval(archiveIfNeeded, 60000); // Check every minute
    return () => clearInterval(interval);
  }, [items, history]);

  const [searchTerm, setSearchTerm] = useState("");

  const filteredItems = useMemo(() => {
    return items.filter(item => 
      item.title.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [items, searchTerm]);

  const groupedItems = useMemo(() => groupItemsByTime(filteredItems), [filteredItems]);

  const stats = useMemo(() => {
    const total = items.length;
    const completed = items.filter(i => i.completed).length;
    const pending = total - completed;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, pending, percent };
  }, [items]);

  const addItem = (e: any) => {
    e.preventDefault();
    if (!newTitle.trim() || !newTime) return;

    const newItem: TimelineItem = {
      id: crypto.randomUUID(),
      title: newTitle.trim(),
      timestamp: new Date(newTime),
      completed: newIsCompleted
    };

    setItems([...items, newItem]);
    addLog("新增行程", `建立了「${newItem.title}」`);
    setNewTitle("");
    setNewTime("");
    setNewIsCompleted(false);
  };

  const toggleComplete = (id: string) => {
    setItems(items.map(item => {
      if (item.id === id) {
        const newState = !item.completed;
        addLog(newState ? "完成行程" : "取消完成", `將「${item.title}」標記為 ${newState ? "已完成" : "未完成"}`);
        return { ...item, completed: newState };
      }
      return item;
    }));
  };

  const deleteItem = (id: string) => {
    const itemToDelete = items.find(i => i.id === id);
    if (itemToDelete) {
      addLog("刪除行程", `移除了「${itemToDelete.title}」`);
    }
    setItems(items.filter(item => item.id !== id));
  };

  return (
    <div className="min-h-screen max-w-2xl mx-auto px-4 py-12">
      <header className="mb-12 text-center relative">
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 flex bg-white border-2 border-slate-900 rounded-full p-1 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] z-10">
          {(["Dad", "Mom", "Kid"] as const).map(role => (
            <button
              key={role}
              onClick={() => setCurrentUser(role)}
              className={`px-3 py-1 rounded-full text-[10px] font-black transition-all ${
                currentUser === role 
                  ? "bg-violet-600 text-white" 
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              {role === "Dad" ? "爸爸" : role === "Mom" ? "媽媽" : "小孩"}
            </button>
          ))}
        </div>
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-center gap-4 mb-3"
        >
          <div className="bg-violet-600 p-3 rounded-2xl text-white shadow-lg rotate-3">
            <Clock size={32} />
          </div>
          <h1 className="text-4xl font-black italic tracking-tighter text-slate-900">CHRONOS</h1>
        </motion.div>
        <p className="text-slate-500 font-medium">你的時間，由你掌控 ✨</p>
      </header>

      {/* Stats Dashboard */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="grid grid-cols-3 gap-4 mb-8"
      >
        <div className="neo-card p-4 rounded-2xl bg-white flex flex-col items-center justify-center">
          <span className="text-2xl font-black text-slate-900">{stats.total}</span>
          <span className="text-[10px] font-bold text-slate-400 uppercase">總計</span>
        </div>
        <div className="neo-card p-4 rounded-2xl bg-violet-50 flex flex-col items-center justify-center border-violet-200">
          <span className="text-2xl font-black text-violet-600">{stats.percent}%</span>
          <span className="text-[10px] font-bold text-violet-400 uppercase">進度</span>
        </div>
        <div className="neo-card p-4 rounded-2xl bg-emerald-50 flex flex-col items-center justify-center border-emerald-200">
          <span className="text-2xl font-black text-emerald-600">{stats.completed}</span>
          <span className="text-[10px] font-bold text-emerald-400 uppercase">完成</span>
        </div>
      </motion.div>

      {/* Search Bar */}
      <div className="relative mb-6">
        <input
          type="text"
          placeholder="搜尋所有項目..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-5 py-3 bg-white border-2 border-slate-900 rounded-2xl shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] focus:translate-x-[2px] focus:translate-y-[2px] focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] transition-all outline-none font-bold"
        />
      </div>

      {/* Add Task Form */}
      <motion.form 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1 }}
        onSubmit={addItem}
        className="neo-card p-6 rounded-3xl mb-4 flex flex-col gap-5"
      >
        <div className="flex flex-col gap-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-400 uppercase ml-1">Event Name</label>
            <div className="relative">
              <input
                id="task-title"
                type="text"
                placeholder="要做什麼呢？"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-violet-500 rounded-2xl transition-all outline-none font-semibold pr-24"
              />
              <button
                type="button"
                onClick={handleAiSuggest}
                disabled={!newTitle || isAiLoading}
                className="absolute right-2 top-2 bottom-2 px-3 bg-white hover:bg-slate-50 border-2 border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] rounded-xl flex items-center gap-1 text-[10px] font-black text-violet-600 transition-all active:scale-95 disabled:grayscale disabled:opacity-50 cursor-pointer"
              >
                {isAiLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                AI 魔法
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-400 uppercase ml-1">Select Time</label>
            <div className="flex gap-2">
              <input
                id="task-time"
                type="datetime-local"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="flex-1 px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-violet-500 rounded-2xl transition-all outline-none font-semibold"
              />
              <div className="flex flex-col gap-1">
                <button 
                  type="button" 
                  onClick={() => adjustTime(15)}
                  className="px-3 py-1 bg-white border-2 border-slate-900 rounded-lg text-[10px] font-black hover:bg-slate-50 active:scale-95 transition-all"
                >
                  +15m
                </button>
                <button 
                  type="button" 
                  onClick={() => adjustTime(-15)}
                  className="px-3 py-1 bg-white border-2 border-slate-900 rounded-lg text-[10px] font-black hover:bg-slate-50 active:scale-95 transition-all"
                >
                  -15m
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100 mt-1">
          {PRESETS.map((p) => (
            <button
              key={p.title}
              type="button"
              onClick={() => usePreset(p)}
              className="px-3 py-1.5 bg-slate-50 hover:bg-violet-50 text-slate-500 hover:text-violet-600 rounded-full text-[10px] font-black transition-colors border-2 border-transparent hover:border-violet-200 cursor-pointer flex items-center gap-1"
            >
              {p.title}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setNewIsCompleted(!newIsCompleted)}
            className={`flex-1 py-4 rounded-2xl border-2 flex items-center justify-center gap-2 font-bold transition-all cursor-pointer ${
              newIsCompleted 
                ? "bg-emerald-50 border-emerald-500 text-emerald-600 shadow-[2px_2px_0px_0px_rgba(16,185,129,1)]" 
                : "bg-white border-slate-200 text-slate-400"
            }`}
          >
            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${newIsCompleted ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-200"}`}>
              {newIsCompleted && <Check size={12} strokeWidth={4} />}
            </div>
            已完成
          </button>

          <button
            id="add-button"
            type="submit"
            disabled={!newTitle || !newTime}
            className="neo-button flex-[2] bg-violet-600 hover:bg-violet-500 disabled:bg-slate-200 disabled:shadow-none text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer text-lg"
          >
            <Plus size={24} strokeWidth={3} />
            加入日課
          </button>
        </div>
      </motion.form>

      <div className="flex justify-between items-center mb-12 gap-4">
        <button 
          onClick={exportToCSV}
          className="text-xs font-black text-white bg-emerald-500 hover:bg-emerald-600 px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer shadow-[3px_3px_0px_0px_rgba(15,23,42,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
        >
          <Save size={14} strokeWidth={3} />
          另存為試算表 (.csv)
        </button>

        <div className="flex gap-4">
          <button 
            onClick={() => setIsExportOpen(!isExportOpen)}
            className="text-xs font-bold text-slate-400 hover:text-emerald-600 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <Download size={14} />
            更多格式
          </button>

          <button 
            onClick={() => setIsImportOpen(!isImportOpen)}
            className="text-xs font-bold text-slate-400 hover:text-violet-600 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <Calendar size={14} />
            批量匯入
          </button>

          <button 
            onClick={() => setShowHistory(!showHistory)}
            className={`text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer ${showHistory ? 'text-amber-600' : 'text-slate-400 hover:text-amber-600'}`}
          >
            <History size={14} />
            歷史日誌
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showHistory && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden mb-12"
          >
            <div className="neo-card p-6 rounded-3xl bg-amber-50 border-amber-200">
              <h3 className="font-black text-amber-900 mb-4 flex items-center gap-2 uppercase tracking-tight text-sm">
                <History size={18} /> 異動歷程與日誌
              </h3>
              
              <div className="mb-6 space-y-2">
                <label className="text-[10px] font-black text-amber-700 uppercase tracking-widest">即時操作歷程</label>
                <div className="max-h-48 overflow-y-auto space-y-2 pr-2 scrollbar-thin scrollbar-thumb-amber-200">
                  {activities.length === 0 ? (
                    <p className="text-[10px] text-amber-600 italic">尚未有操作紀錄</p>
                  ) : (
                    activities.map(act => (
                      <div key={act.id} className="bg-white/80 p-2 rounded-lg border border-amber-100 flex items-start gap-3">
                        <div className={`mt-1 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black border ${
                          act.user === "Dad" ? "bg-blue-100 text-blue-600 border-blue-200" :
                          act.user === "Mom" ? "bg-rose-100 text-rose-600 border-rose-200" :
                          "bg-emerald-100 text-emerald-600 border-emerald-200"
                        }`}>
                          {act.user[0]}
                        </div>
                        <div className="flex-1">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black text-slate-900">{act.action}</span>
                            <span className="text-[8px] font-bold text-slate-400">{new Date(act.timestamp).toLocaleTimeString()}</span>
                          </div>
                          <p className="text-[10px] text-slate-500 font-medium">{act.details}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-black text-amber-700 uppercase tracking-widest">每日存檔紀錄</label>
                {history.length === 0 ? (
                  <p className="text-amber-600 text-xs text-center py-4 font-bold">尚無每日存檔</p>
                ) : (
                  history.map((h, i) => (
                    <div key={i} className="bg-white p-4 rounded-2xl border-2 border-amber-200 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-black text-slate-900">{h.date}</p>
                        <p className="text-[10px] font-bold text-slate-400">完成 {h.completed} / 總計 {h.total}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-12 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-emerald-500" 
                            style={{ width: `${Math.round((h.completed/h.total)*100)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-black text-emerald-600">{Math.round((h.completed/h.total)*100)}%</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isExportOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden mb-12"
          >
            <div className="neo-card p-6 rounded-3xl bg-slate-50 flex flex-col gap-4">
              <h3 className="font-black text-slate-900 flex items-center gap-2">
                <Download size={20} className="text-emerald-500" />
                選擇匯出格式
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={exportToCSV}
                  className="bg-white border-2 border-slate-900 p-4 rounded-2xl flex flex-col items-center gap-2 hover:bg-emerald-50 transition-all cursor-pointer shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                >
                  <FileSpreadsheet className="text-emerald-600" />
                  <span className="font-bold text-xs">CSV (Google 試算表)</span>
                </button>
                <button 
                  onClick={exportToMarkdown}
                  className="bg-white border-2 border-slate-900 p-4 rounded-2xl flex flex-col items-center gap-2 hover:bg-blue-50 transition-all cursor-pointer shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                >
                  <FileText className="text-blue-600" />
                  <span className="font-bold text-xs">Markdown (Google 文件)</span>
                </button>
                <button 
                  onClick={exportToICS}
                  className="bg-white border-2 border-slate-900 p-4 rounded-2xl flex flex-col items-center gap-2 hover:bg-amber-50 transition-all cursor-pointer shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none col-span-2"
                >
                  <CalendarRange className="text-amber-600" />
                  <span className="font-bold text-xs">ICS (Google 日曆)</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isImportOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden mb-12"
          >
            <div className="neo-card p-6 rounded-3xl bg-slate-900 text-white">
              <div className="flex justify-between items-center mb-2">
                <h3 className="font-bold flex items-center gap-2">
                  <Plus size={18} className="text-violet-400" />
                  貼上課程 JSON
                </h3>
                <button 
                  onClick={() => setImportText(JSON.stringify([
                    {"title": "🏫 晨間活動", "time": "08:00"},
                    {"title": "📚 國補課", "time": "08:40"},
                    {"title": "🍱 午餐時間", "time": "12:00"},
                    {"title": "🏀 體育課", "time": "13:30"},
                    {"title": "👋 放學回家", "time": "16:00"}
                  ], null, 2))}
                  className="text-[10px] bg-slate-800 hover:bg-slate-700 px-2 py-1 rounded-lg border border-slate-700 text-slate-300 font-bold transition-all"
                >
                  填入國小範例
                </button>
              </div>
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='[{"title":"數學","time":"09:00"}]'
                className="w-full h-32 bg-slate-800 rounded-xl p-4 font-mono text-xs focus:ring-2 focus:ring-violet-500 outline-none mb-4 text-white"
              />
              <button 
                onClick={bulkImport}
                className="w-full bg-white text-slate-900 font-black py-3 rounded-xl hover:bg-violet-400 hover:text-white transition-all cursor-pointer"
              >
                確認匯入
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Groups Section */}
      <div className="space-y-10 relative">
        {/* Timeline vertical line */}
        <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-100 -z-10" />

        <AnimatePresence mode="popLayout">
          {groupedItems.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-20 bg-gray-50/50 rounded-3xl border-2 border-dashed border-gray-200"
            >
              <Calendar className="mx-auto text-gray-300 mb-4" size={48} />
              <p className="text-gray-400 font-medium">目前沒有任何項目，開始規劃你的時間吧！</p>
            </motion.div>
          ) : (
            groupedItems.map((group, groupIdx) => (
              <motion.section 
                key={group.label}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 * groupIdx }}
                className="space-y-4"
              >
                <div className="flex items-center gap-3">
                  <div className={`shrink-0 w-8 h-8 rounded-full border-2 border-slate-900 bg-white z-10 flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]`}>
                    <div className={`w-2 h-2 rounded-full ${group.color.split(' ')[0].replace('text-', 'bg-')}`} />
                  </div>
                  <h2 className={`text-base font-black uppercase tracking-widest ${group.color.split(' ')[0]}`}>
                    {group.label}
                  </h2>
                </div>

                <div className="ml-10 space-y-4">
                  <AnimatePresence mode="popLayout">
                    {group.items.map((item) => (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className={`group bg-white p-5 rounded-3xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] transition-all ${item.completed ? 'opacity-50 grayscale' : ''}`}
                      >
                        {editingId === item.id ? (
                          <div className="space-y-4">
                            <div className="flex justify-between items-center">
                              <label className="text-[10px] font-black text-violet-500 uppercase tracking-widest">正在即時編輯...</label>
                              <button onClick={() => setEditingId(null)} className="text-[10px] bg-slate-900 text-white px-2 py-1 rounded-lg font-black hover:bg-violet-600 transition-colors">收合</button>
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-slate-400 uppercase">行程名稱</label>
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => handleEditTitleChange(e.target.value)}
                                className="w-full px-4 py-3 bg-white border-2 border-slate-900 rounded-xl font-bold outline-none focus:ring-2 focus:ring-violet-500"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-slate-400 uppercase">調整時間 (自動儲存)</label>
                              <div className="flex flex-col gap-2">
                                <input
                                  type="datetime-local"
                                  value={editTime}
                                  onChange={(e) => handleEditTimeChange(e.target.value)}
                                  className="w-full px-4 py-3 bg-white border-2 border-slate-900 rounded-xl font-bold outline-none"
                                />
                                <div className="grid grid-cols-4 gap-2">
                                  <button onClick={() => adjustTime(-60, true)} className="py-2 bg-white border-2 border-slate-900 rounded-xl text-xs font-black hover:bg-slate-50">-1h</button>
                                  <button onClick={() => adjustTime(-15, true)} className="py-2 bg-white border-2 border-slate-900 rounded-xl text-xs font-black hover:bg-slate-50">-15m</button>
                                  <button onClick={() => adjustTime(15, true)} className="py-2 bg-white border-2 border-slate-900 rounded-xl text-xs font-black hover:bg-slate-50">+15m</button>
                                  <button onClick={() => adjustTime(60, true)} className="py-2 bg-white border-2 border-slate-900 rounded-xl text-xs font-black hover:bg-slate-50">+1h</button>
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4 flex-1">
                              <button 
                                id={`toggle-${item.id}`}
                                onClick={() => toggleComplete(item.id)}
                                className={`transition-transform active:scale-90 ${item.completed ? 'text-violet-600' : 'text-slate-300'}`}
                              >
                                {item.completed ? (
                                  <CheckCircle2 size={26} fill="currentColor" className="text-white fill-violet-600" />
                                ) : (
                                  <Circle size={26} strokeWidth={2.5} />
                                )}
                              </button>
                              <div className="cursor-pointer" onClick={() => startEditing(item)}>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3 className={`text-lg font-bold transition-all ${item.completed ? 'text-slate-500' : 'text-slate-900'}`}>
                                    {item.title}
                                  </h3>
                                  {item.completed && (
                                    <span className="flex items-center gap-0.5 px-2 py-0.5 bg-emerald-100 text-emerald-700 text-[10px] font-black rounded-lg">
                                      <Check size={10} strokeWidth={4} />
                                      已完成
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-400 mt-1">
                                  <span className="bg-slate-100 px-2 py-0.5 rounded-lg flex items-center gap-1">
                                    <Clock size={12} strokeWidth={3} />
                                    {item.timestamp.toLocaleString('zh-TW', { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                  <span className="text-violet-500 font-black uppercase tracking-tighter">{formatRelativeTime(item.timestamp)}</span>
                                </div>
                              </div>
                            </div>
                            
                            <button
                              id={`delete-${item.id}`}
                              onClick={() => deleteItem(item.id)}
                              className="p-3 text-slate-300 hover:text-rose-500 transition-all rounded-xl hover:bg-rose-50"
                            >
                              <Trash2 size={20} />
                            </button>
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </motion.section>
            ))
          )}
        </AnimatePresence>
      </div>

      <footer className="mt-20 pt-8 border-t border-gray-100 text-center">
        <p className="text-gray-400 text-sm">Chronos - 讓每分每秒都井然有序</p>
      </footer>
    </div>
  );
}
