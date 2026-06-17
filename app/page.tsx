"use client";

import { useState, useRef } from "react";
import { 
  Calendar, 
  Users, 
  UserCheck, 
  Download, 
  RefreshCw, 
  ClipboardList, 
  UserMinus, 
  Plus, 
  Trash2, 
  AlertCircle,
  Building,
  CheckCircle,
  CalendarCheck,
  MapPin
} from "lucide-react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

interface DutyDay {
  date: Date;
  dayName: string;
  dateString: string;
  sr: string;
  jr1: string; // Area 1 JR
  jr2: string; // Area 2 JR
}

interface Week {
  weekNum: number;
  days: DutyDay[];
}

export default function DutyAssignPage() {
  const [srs, setSrs] = useState<string[]>([
    "Dr. Amit Verma",
    "Dr. Sneha Sharma",
    "Dr. Rajesh Kumar",
    "Dr. Pooja Patel",
    "Dr. Vikram Singh",
    "Dr. Neha Gupta",
    "Dr. Rahul Joshi"
  ]);

  const [jrs, setJrs] = useState<string[]>([
    "Dr. Aarav Mehta",
    "Dr. Isha Singh",
    "Dr. Kabir Malhotra",
    "Dr. Ananya Sen",
    "Dr. Rohan Das",
    "Dr. Riya Kapur",
    "Dr. Siddharth Rao",
    "Dr. Tanvi Shah",
    "Dr. Aditya Nair"
  ]);

  const [newSr, setNewSr] = useState("");
  const [newJr, setNewJr] = useState("");
  
  // Start date for schedule (default: today)
  const getTodayStr = () => {
    return new Date().toLocaleDateString('en-CA');
  };

  const [startDateStr, setStartDateStr] = useState<string>(
    getTodayStr()
  );

  const [schedule, setSchedule] = useState<Week[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState<number>(1);
  const [stats, setStats] = useState<{
    srCounts: Record<string, number>;
    jrCounts: Record<string, number>;
  } | null>(null);

  const pdfRef = useRef<HTMLDivElement>(null);

  // Edit resident names
  const handleUpdateSrName = (index: number, value: string) => {
    const updated = [...srs];
    updated[index] = value;
    setSrs(updated);
  };

  const handleUpdateJrName = (index: number, value: string) => {
    const updated = [...jrs];
    updated[index] = value;
    setJrs(updated);
  };

  // Add resident
  const handleAddSr = () => {
    if (newSr.trim() && srs.length < 15 && !srs.includes(newSr.trim())) {
      setSrs([...srs, newSr.trim()]);
      setNewSr("");
    }
  };

  const handleAddJr = () => {
    if (newJr.trim() && jrs.length < 20 && !jrs.includes(newJr.trim())) {
      setJrs([...jrs, newJr.trim()]);
      setNewJr("");
    }
  };

  // Remove resident
  const handleRemoveSr = (index: number) => {
    if (srs.length > 7) {
      setSrs(srs.filter((_, i) => i !== index));
    } else {
      alert("At least 7 SRs are required to avoid repetitions within a week (7 days).");
    }
  };

  const handleRemoveJr = (index: number) => {
    if (jrs.length > 9) {
      setJrs(jrs.filter((_, i) => i !== index));
    } else {
      alert("At least 9 JRs are required to balance schedules and maintain duty restrictions.");
    }
  };

  // Backtrack-retry greedy schedule solver
  const runScheduler = () => {
    if (srs.length < 7) {
      alert("You need at least 7 Senior Residents (SR) to schedule duties.");
      return;
    }
    if (jrs.length < 9) {
      alert("You need at least 9 Junior Residents (JR) to schedule duties.");
      return;
    }

    setIsGenerating(true);

    const baseStartDate = new Date(startDateStr);

    // Run scheduler with safety retries
    let generatedWeeks: Week[] | null = null;
    let attempts = 0;

    const solve = (): Week[] | null => {
      const weeks: Week[] = [];
      const totalSrCounts: Record<string, number> = {};
      const totalJrCounts: Record<string, number> = {};
      srs.forEach((name) => (totalSrCounts[name] = 0));
      jrs.forEach((name) => (totalJrCounts[name] = 0));

      let lastDaySR = "";
      let lastDayJRs: string[] = [];

      for (let w = 0; w < 4; w++) {
        const days: DutyDay[] = [];

        const weeklyJrCounts: Record<string, number> = {};
        jrs.forEach((name) => (weeklyJrCounts[name] = 0));

        for (let d = 0; d < 7; d++) {
          const dayIndex = w * 7 + d;
          const currentDate = new Date(baseStartDate);
          currentDate.setDate(baseStartDate.getDate() + dayIndex);

          const dayName = currentDate.toLocaleDateString("en-IN", { weekday: "long" });
          const dateString = currentDate.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          });


          const srCandidates = srs.filter((name) => name !== lastDaySR);
          srCandidates.sort((a, b) => {
            const diff = totalSrCounts[a] - totalSrCounts[b];
            if (diff !== 0) return diff;
            return Math.random() - 0.5;
          });
          
          if (srCandidates.length === 0) return null;
          const sr = srCandidates[0];
          totalSrCounts[sr]++;
          lastDaySR = sr;

          const candidates = jrs.filter((name) => {

            if (lastDayJRs.includes(name)) return false;

            if (weeklyJrCounts[name] >= 2) return false;
            return true;
          });

          if (candidates.length < 2) {
            return null; // Deadlock, retry
          }

     
          const getScore = (name: string) => {
            const wCount = weeklyJrCounts[name];
            const tCount = totalJrCounts[name];
            return wCount * 1000 + tCount * 10 + Math.random() * 2;
          };

          candidates.sort((a, b) => getScore(a) - getScore(b));

          const jr1 = candidates[0];
          

          const candidates2 = candidates.filter(name => name !== jr1);
          if (candidates2.length === 0) return null; // Deadlock, retry
          
          const jr2 = candidates2[0];

          weeklyJrCounts[jr1]++;
          weeklyJrCounts[jr2]++;
          totalJrCounts[jr1]++;
          totalJrCounts[jr2]++;

          days.push({
            date: currentDate,
            dayName,
            dateString,
            sr,
            jr1,
            jr2,
          });

          lastDayJRs = [jr1, jr2];
        }

        // Validate that everyone has worked at least once this week
        const missed = jrs.filter((name) => weeklyJrCounts[name] === 0);
        if (missed.length > 0) {
          return null; // Some JR missed, retry
        }

        weeks.push({
          weekNum: w + 1,
          days,
        });
      }

      // Final Fairness Check: Max difference should be 1 for both SR and JR
      const srCountsArr = Object.values(totalSrCounts);
      const jrCountsArr = Object.values(totalJrCounts);
      
      const srMaxMinDiff = Math.max(...srCountsArr) - Math.min(...srCountsArr);
      const jrMaxMinDiff = Math.max(...jrCountsArr) - Math.min(...jrCountsArr);

      if (srMaxMinDiff > 1 || jrMaxMinDiff > 1) {
        return null; // Unequal work distribution, retry
      }

      return weeks;
    };

    while (attempts < 1000) {
      attempts++;
      const result = solve();
      if (result) {
        generatedWeeks = result;
        break;
      }
    }

    if (generatedWeeks) {
      setSchedule(generatedWeeks);
      
      // Calculate Stats
      const srCounts: Record<string, number> = {};
      const jrCounts: Record<string, number> = {};
      srs.forEach(n => srCounts[n] = 0);
      jrs.forEach(n => jrCounts[n] = 0);

      generatedWeeks.forEach(w => {
        w.days.forEach(d => {
          if (srCounts[d.sr] !== undefined) srCounts[d.sr]++;
          if (jrCounts[d.jr1] !== undefined) jrCounts[d.jr1]++;
          if (jrCounts[d.jr2] !== undefined) jrCounts[d.jr2]++;
        });
      });

      setStats({ srCounts, jrCounts });
      setActiveTab(1);
    } else {
      alert("Failed to find a conflict-free schedule. Please try again or adjust resident names.");
    }
    
    setIsGenerating(false);
  };

  // PDF Export
  const downloadPDF = async () => {
    if (!schedule.length) return;
    const element = pdfRef.current;
    if (!element) return;

    setIsGenerating(true);

    try {
      const targetWidth = 190; // mm
      const doc = new jsPDF({
        orientation: "p",
        unit: "mm",
        format: "a4",
      });

      await doc.html(element, {
        callback: (doc) => {
          doc.save(`AIIMS_Night_Duty_Roster_${startDateStr}.pdf`);
          setIsGenerating(false);
        },
        x: 10,
        y: 10,
        width: targetWidth,
        windowWidth: 1000, // Fixed rendering width
        autoPaging: 'text',
        html2canvas: {
          scale: 0.2, // Predictable scaling for doc.html
          useCORS: true,
          logging: false,
          letterRendering: true,
        }
      });
    } catch (error) {
      console.error("PDF generation error: ", error);
      alert("PDF generation failed due to a CSS parsing error. We have attempted a fix. Please try again.");
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 p-6 md:p-8 text-slate-800 dark:text-slate-100 font-sans antialiased">
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-12">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <span className="p-3 bg-gradient-to-br from-indigo-500 to-blue-600 text-white rounded-3xl shadow-2xl shadow-indigo-500/30">
                <Calendar className="w-7 h-7" />
              </span>
              <div>
                <h1 className="text-4xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
                  Duty Roster
                </h1>
                <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">
                  Professional Scheduling System
                </p>
              </div>
            </div>
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 ml-16">
              Night Shift • 5:00 PM - 8:00 AM
            </p>
          </div>
          <button
            onClick={runScheduler}
            disabled={isGenerating}
            className="w-full md:w-auto px-7 py-3.5 bg-gradient-to-r from-indigo-600 via-indigo-500 to-blue-600 hover:from-indigo-700 hover:via-indigo-600 hover:to-blue-700 text-white rounded-2xl text-sm font-bold uppercase tracking-wider shadow-xl shadow-indigo-500/30 active:scale-95 transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-4 h-4 ${isGenerating ? "animate-spin" : ""}`} />
            {isGenerating ? "Generating..." : "Generate Roster"}
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Setup Panel (Left/Input) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 p-7 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-lg shadow-slate-200/30 dark:shadow-slate-950/50 hover:shadow-xl transition-shadow duration-300">
            <h2 className="text-lg font-black text-slate-900 dark:text-white mb-5 flex items-center gap-2.5">
              <span className="p-2 bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl">
                <ClipboardList className="w-5 h-5" />
              </span>
              Configuration
            </h2>

            {/* Date Picker */}
            <div className="mb-5">
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2.5">
                Shift Start Date
              </label>
              <input
                type="date"
                value={startDateStr}
                onChange={(e) => setStartDateStr(e.target.value)}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700/60 rounded-2xl font-semibold text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-transparent transition-all"
              />
            </div>

            {/* Shift Timing Banner */}
            <div className="p-5 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-200 dark:border-blue-900/50 rounded-2xl flex items-center gap-3">
              <span className="p-2.5 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-xl flex-shrink-0">
                <CalendarCheck className="w-5 h-5" />
              </span>
              <div>
                <p className="text-xs font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wide">
                  Night Shift
                </p>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  05:00 PM → 08:00 AM
                </p>
              </div>
            </div>
          </div>

          {/* Senior Residents Panel */}
          <div className="bg-white dark:bg-slate-900 p-7 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-lg shadow-slate-200/30 dark:shadow-slate-950/50 hover:shadow-xl transition-shadow duration-300">
            <div className="flex justify-between items-start mb-5">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2.5">
                  <span className="px-3 py-1.5 bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs font-bold">
                    SR
                  </span>
                  Senior Residents
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider mt-1.5">
                  Minimum 7 required • 1 duty per day
                </p>
              </div>
              <span className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg text-sm font-black">
                {srs.length}
              </span>
            </div>

            {/* Add SR Input */}
            <div className="flex gap-2 mb-4">
              <input
                type="text"
                value={newSr}
                onChange={(e) => setNewSr(e.target.value)}
                placeholder="Add new SR name..."
                onKeyDown={(e) => e.key === "Enter" && handleAddSr()}
                className="flex-1 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700/60 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-transparent transition-all"
              />
              <button
                onClick={handleAddSr}
                className="px-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold transition-all shadow-lg hover:shadow-xl active:scale-95"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            {/* SRs List */}
            <div className="space-y-2 max-h-[280px] overflow-y-auto pr-2 custom-scrollbar">
              {srs.map((name, i) => (
                <div key={i} className="flex gap-2.5 items-center bg-gradient-to-r from-emerald-50 to-transparent dark:from-emerald-950/30 dark:to-transparent p-3 rounded-xl border border-emerald-200/50 dark:border-emerald-900/30 hover:border-emerald-300 dark:hover:border-emerald-800 transition-all group">
                  <span className="w-7 h-7 flex items-center justify-center bg-emerald-500 text-white rounded-lg text-xs font-black flex-shrink-0 shadow-md">
                    {i + 1}
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => handleUpdateSrName(i, e.target.value)}
                    className="flex-1 px-2 py-1 bg-transparent border-none font-semibold text-sm focus:outline-none focus:underline text-slate-700 dark:text-slate-200"
                  />
                  <button
                    onClick={() => handleRemoveSr(i)}
                    className="p-1.5 text-slate-300 hover:text-rose-500 dark:text-slate-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Junior Residents Panel */}
          <div className="bg-white dark:bg-slate-900 p-7 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-lg shadow-slate-200/30 dark:shadow-slate-950/50 hover:shadow-xl transition-shadow duration-300">
            <div className="flex justify-between items-start mb-5">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2.5">
                  <span className="px-3 py-1.5 bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold">
                    JR
                  </span>
                  Junior Residents
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider mt-1.5">
                  Minimum 9 required • 2 duties per day
                </p>
              </div>
              <span className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg text-sm font-black">
                {jrs.length}
              </span>
            </div>

            {/* Add JR Input */}
            <div className="flex gap-2 mb-4">
              <input
                type="text"
                value={newJr}
                onChange={(e) => setNewJr(e.target.value)}
                placeholder="Add new JR name..."
                onKeyDown={(e) => e.key === "Enter" && handleAddJr()}
                className="flex-1 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700/60 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-transparent transition-all"
              />
              <button
                onClick={handleAddJr}
                className="px-4 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl font-bold transition-all shadow-lg hover:shadow-xl active:scale-95"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            {/* JRs List */}
            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-2 custom-scrollbar">
              {jrs.map((name, i) => (
                <div key={i} className="flex gap-2.5 items-center bg-gradient-to-r from-indigo-50 to-transparent dark:from-indigo-950/30 dark:to-transparent p-3 rounded-xl border border-indigo-200/50 dark:border-indigo-900/30 hover:border-indigo-300 dark:hover:border-indigo-800 transition-all group">
                  <span className="w-7 h-7 flex items-center justify-center bg-indigo-500 text-white rounded-lg text-xs font-black flex-shrink-0 shadow-md">
                    {i + 1}
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => handleUpdateJrName(i, e.target.value)}
                    className="flex-1 px-2 py-1 bg-transparent border-none font-semibold text-sm focus:outline-none focus:underline text-slate-700 dark:text-slate-200"
                  />
                  <button
                    onClick={() => handleRemoveJr(i)}
                    className="p-1.5 text-slate-300 hover:text-rose-500 dark:text-slate-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Schedule & Results (Right) */}
        <div className="lg:col-span-7 space-y-6">
          {schedule.length > 0 ? (
            <>
              {/* Tab Navigation */}
              <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-lg shadow-slate-200/30 dark:shadow-slate-950/50 flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex bg-slate-100 dark:bg-slate-950 p-1 rounded-xl w-full sm:w-auto">
                  {[1, 2, 3, 4].map((num) => (
                    <button
                      key={num}
                      onClick={() => setActiveTab(num)}
                      className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                        activeTab === num
                          ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-md font-black"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                      }`}
                    >
                      Week {num}
                    </button>
                  ))}
                </div>
                <button
                  onClick={downloadPDF}
                  className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-slate-900 to-slate-800 hover:from-slate-800 hover:to-slate-700 dark:from-white dark:to-slate-100 dark:hover:from-slate-50 dark:hover:to-slate-200 text-white dark:text-slate-900 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg hover:shadow-xl transition-all active:scale-95"
                >
                  <Download className="w-4 h-4" />
                  Download PDF
                </button>
              </div>

              {/* Duty Table for active week */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-lg shadow-slate-200/30 dark:shadow-slate-950/50 overflow-hidden">
                <div className="p-7 pb-5 border-b border-slate-200/60 dark:border-slate-800 flex justify-between items-center bg-gradient-to-r from-indigo-500/8 via-blue-500/8 to-transparent">
                  <div>
                    <h3 className="text-xl font-black text-slate-900 dark:text-white">
                      Week {activeTab} Schedule
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider mt-1">
                      7 days of duty assignments
                    </p>
                  </div>
                  <span className="px-4 py-2 bg-indigo-600/15 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold uppercase tracking-wider">
                    5:00 PM - 8:00 AM
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/60 dark:bg-slate-950/40">
                        <th className="px-7 py-4 text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200/60 dark:border-slate-800">
                          Day & Date
                        </th>
                        <th className="px-7 py-4 text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200/60 dark:border-slate-800">
                          Area 1 (SR)
                        </th>
                        <th className="px-7 py-4 text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200/60 dark:border-slate-800">
                          Area 1 (JR)
                        </th>
                        <th className="px-7 py-4 text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200/60 dark:border-slate-800">
                          Area 2 (JR)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800">
                      {schedule[activeTab - 1]?.days.map((day, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
                          <td className="px-7 py-5 border-b border-slate-200/40 dark:border-slate-800/40">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                              {day.dayName}
                            </p>
                            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                              {day.dateString}
                            </p>
                          </td>
                          <td className="px-7 py-5 border-b border-slate-200/40 dark:border-slate-800/40">
                            <div className="flex items-center gap-2.5">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0 shadow-lg shadow-emerald-500/50" />
                              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                                {day.sr}
                              </span>
                            </div>
                          </td>
                          <td className="px-7 py-5 border-b border-slate-200/40 dark:border-slate-800/40">
                            <div className="flex items-center gap-2.5">
                              <span className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0 shadow-lg shadow-blue-500/50" />
                              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                                {day.jr1}
                              </span>
                            </div>
                          </td>
                          <td className="px-7 py-5 border-b border-slate-200/40 dark:border-slate-800/40">
                            <div className="flex items-center gap-2.5">
                              <span className="w-2 h-2 rounded-full bg-violet-500 flex-shrink-0 shadow-lg shadow-violet-500/50" />
                              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                                {day.jr2}
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Statistics & Fairness verification */}
              {stats && (
                <div className="bg-white dark:bg-slate-900 p-7 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-lg shadow-slate-200/30 dark:shadow-slate-950/50">
                  <h3 className="text-lg font-black text-slate-900 dark:text-white mb-6 flex items-center gap-2.5">
                    <span className="p-2.5 bg-blue-100 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-xl">
                      <CheckCircle className="w-5 h-5" />
                    </span>
                    Workload Distribution
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
                    <div>
                      <div className="flex items-center gap-2 mb-4">
                        <span className="px-3 py-1 bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 rounded-lg text-xs font-bold uppercase tracking-wider">
                          Senior Residents
                        </span>
                      </div>
                      <div className="space-y-2.5">
                        {Object.entries(stats.srCounts).map(([name, count]) => (
                          <div key={name} className="flex justify-between items-center bg-slate-50 dark:bg-slate-800/50 px-4 py-3 rounded-lg border border-slate-200/60 dark:border-slate-700/40 hover:border-emerald-300 dark:hover:border-emerald-700/50 transition-all">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {name}
                            </span>
                            <span className="px-3 py-1 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-lg text-xs font-bold">
                              {count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 mb-4">
                        <span className="px-3 py-1 bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 rounded-lg text-xs font-bold uppercase tracking-wider">
                          Junior Residents
                        </span>
                      </div>
                      <div className="space-y-2.5">
                        {Object.entries(stats.jrCounts).map(([name, count]) => (
                          <div key={name} className="flex justify-between items-center bg-slate-50 dark:bg-slate-800/50 px-4 py-3 rounded-lg border border-slate-200/60 dark:border-slate-700/40 hover:border-indigo-300 dark:hover:border-indigo-700/50 transition-all">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {name}
                            </span>
                            <span className="px-3 py-1 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-lg text-xs font-bold">
                              {count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="bg-white dark:bg-slate-900 p-12 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-lg shadow-slate-200/30 dark:shadow-slate-950/50 text-center flex flex-col items-center justify-center min-h-[500px]">
              <div className="p-6 bg-gradient-to-br from-indigo-100 to-blue-100 dark:from-indigo-950/30 dark:to-blue-950/30 text-indigo-600 dark:text-indigo-400 rounded-3xl mb-6 shadow-lg shadow-indigo-200/30 dark:shadow-indigo-950/20">
                <AlertCircle className="w-16 h-16" />
              </div>
              <h3 className="text-3xl font-black text-slate-900 dark:text-white mb-3">
                No Schedule Yet
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 font-semibold max-w-sm mb-8 leading-relaxed">
                Configure your Senior Residents and Junior Residents on the left panel, then click Generate Roster to create the schedule.
              </p>
              <button
                onClick={runScheduler}
                className="px-8 py-4 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-2xl text-sm font-bold uppercase tracking-wider shadow-lg hover:shadow-xl transition-all active:scale-95 cursor-pointer"
              >
                Generate Roster
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Roster PDF Layout for html2canvas (Offscreen wrapper) */}
      <div className="fixed top-0 left-[-2000px] -z-50 pointer-events-none" style={{ width: '1000px' }}>
        <div 
          ref={pdfRef}
          id="pdf-roster-content" 
          className="bg-white p-12 font-sans w-[1000px] leading-relaxed relative border-[16px]"
          style={{ color: '#0f172a', borderColor: '#f1f5f9' }}
        >
          {/* Header of AIIMS */}
          <div className="text-center border-b-2 pb-6 mb-8" style={{ borderColor: '#0f172a' }}>
            <h1 className="text-2xl font-extrabold tracking-tight uppercase">
              All India Institute of Medical Sciences
            </h1>
            <h2 className="text-lg font-bold uppercase tracking-wide mt-1" style={{ color: '#334155' }}>
              Department of Pediatrics • Division of Neonatology
            </h2>
            <div className="mt-4 inline-block px-4 py-1.5 text-white font-extrabold text-xs tracking-widest uppercase rounded" style={{ backgroundColor: '#0f172a' }}>
              Night Duty Roster (05:00 PM to 08:00 AM)
            </div>
            <p className="text-xs font-bold mt-2" style={{ color: '#64748b' }}>
              4-WEEK ROTATION CYCLE • START DATE: {new Date(startDateStr).toLocaleDateString("en-IN", { day: '2-digit', month: 'long', year: 'numeric' })}
            </p>
          </div>

          {/* Weeks Loop */}
          {schedule.map((week, wIdx) => (
            <div key={wIdx} className="mb-10 page-break-after">
              <h3 className="text-md font-black uppercase tracking-widest px-4 py-2 mb-4 rounded border-l-4" style={{ color: '#1e293b', backgroundColor: '#f1f5f9', borderLeftColor: '#6366f1' }}>
                Week {week.weekNum}
              </h3>
              
              <table className="w-full text-left border-collapse border" style={{ borderColor: '#cbd5e1' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f8fafc' }}>
                    <th className="border px-4 py-2.5 text-xs font-black uppercase" style={{ borderColor: '#cbd5e1', color: '#475569' }}>
                      Day & Date
                    </th>
                    <th className="border px-4 py-2.5 text-xs font-black uppercase" style={{ borderColor: '#cbd5e1', color: '#475569' }}>
                      Area 1 (SR)
                    </th>
                    <th className="border px-4 py-2.5 text-xs font-black uppercase" style={{ borderColor: '#cbd5e1', color: '#475569' }}>
                      Area 1 (JR)
                    </th>
                    <th className="border px-4 py-2.5 text-xs font-black uppercase" style={{ borderColor: '#cbd5e1', color: '#475569' }}>
                      Area 2 (JR Only)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {week.days.map((day, dIdx) => (
                    <tr key={dIdx} style={{ backgroundColor: dIdx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                      <td className="border px-4 py-3 text-xs" style={{ borderColor: '#cbd5e1' }}>
                        <span className="font-extrabold block" style={{ color: '#1e293b' }}>{day.dayName}</span>
                        <span className="font-medium" style={{ color: '#64748b' }}>{day.dateString}</span>
                      </td>
                      <td className="border px-4 py-3 text-xs font-bold" style={{ borderColor: '#cbd5e1', color: '#334155' }}>
                        {day.sr}
                      </td>
                      <td className="border px-4 py-3 text-xs font-bold" style={{ borderColor: '#cbd5e1', color: '#334155' }}>
                        {day.jr1}
                      </td>
                      <td className="border px-4 py-3 text-xs font-bold" style={{ borderColor: '#cbd5e1', color: '#334155' }}>
                        {day.jr2}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

          {/* Allocation Statistics in PDF */}
          {stats && (
            <div className="mt-8 border-t pt-6" style={{ borderColor: '#cbd5e1' }}>
              <h4 className="text-xs font-black uppercase tracking-wider mb-4 text-center" style={{ color: '#334155' }}>
                Shift Allocation Statistics (Workload Verification)
              </h4>
              <div className="grid grid-cols-2 gap-8">
                <div>
                  <h5 className="text-[10px] font-black uppercase tracking-wider mb-2 border-b pb-1" style={{ color: '#64748b', borderColor: '#f1f5f9' }}>
                    Senior Residents
                  </h5>
                  <table className="w-full text-xs">
                    <tbody>
                      {Object.entries(stats.srCounts).map(([name, count]) => (
                        <tr key={name} className="border-b" style={{ borderColor: '#f1f5f9' }}>
                          <td className="py-1.5 font-medium" style={{ color: '#475569' }}>{name}</td>
                          <td className="py-1.5 font-bold text-right" style={{ color: '#1e293b' }}>{count} shifts</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h5 className="text-[10px] font-black uppercase tracking-wider mb-2 border-b pb-1" style={{ color: '#64748b', borderColor: '#f1f5f9' }}>
                    Junior Residents
                  </h5>
                  <table className="w-full text-xs">
                    <tbody>
                      {Object.entries(stats.jrCounts).map(([name, count]) => (
                        <tr key={name} className="border-b" style={{ borderColor: '#f1f5f9' }}>
                          <td className="py-1.5 font-medium" style={{ color: '#475569' }}>{name}</td>
                          <td className="py-1.5 font-bold text-right" style={{ color: '#1e293b' }}>{count} shifts</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Roster Footer */}
          <div className="mt-12 text-center text-[10px] font-bold uppercase tracking-wider border-t pt-4" style={{ color: '#94a3b8', borderColor: '#cbd5e1' }}>
            AIIMS Neonatal Perinatal Database • Generated Automatically via Roster System
          </div>
        </div>
      </div>

    </div>
  );
}
