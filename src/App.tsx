import { onAuthStateChanged, type User } from 'firebase/auth';
import { CheckCircle2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AcousticConsole } from './components/AcousticConsole';
import { FloatingMiniTimer } from './components/FloatingMiniTimer';
import { FocusAnalytics } from './components/FocusAnalytics';
import { Header } from './components/Header';
import { SplashScreen } from './components/SplashScreen';
import { StudyChecklist } from './components/StudyChecklist';
import { TimerStage } from './components/TimerStage';
import { WordPuzzle } from './components/WordPuzzle';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import { useTimer } from './hooks/useTimer';
import {
  createCloudSession,
  createCloudTask,
  deleteCloudHistoryEntry,
  deleteCloudSession,
  deleteCloudTask,
  ensureAndLoadCloudWorkspace,
  hasLegacyDemoCloudData,
  resetCloudWorkspace,
  seedCloudFromLocal,
  setCloudTaskActiveBatch,
  updateCloudTaskDone,
  updateCloudWorkspacePrefs,
  upsertCloudHistoryEntry,
} from './services/firestoreSync';
import type {
  AcousticScene,
  ActiveView,
  AudioState,
  ChannelPlaybackStatus,
  DailyPuzzleState,
  FocusSessionRecord,
  MiniSizeMode,
  SoundChannelId,
  StudyTask,
  TaskCategory,
  TaskHistoryMap,
  TimerMode,
} from './types';
import { audioEngine } from './utils/audioEngine';
import { floatingTimerPiP } from './utils/floatingTimerPip';
import {
  getInitialAudioState,
  getLocalDateKey,
  getSeededFocusSessions,
  loadState,
  loadTasksWithRollover,
  saveState,
  STORAGE_KEYS,
  TIMER_MODES,
} from './utils/storage';
import {
  generateOrUpdateDailyPuzzle,
  getRemainingUnusedWordCount,
} from './utils/wordPuzzle';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
  }, []);
  const [activeView, setActiveView] = useState<ActiveView>('timer');

  // Firebase Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);

  // Tasks & History with automatic next-day continuation
  const initialTaskBundle = useMemo(() => loadTasksWithRollover(), []);
  const [todayKey, setTodayKey] = useState<string>(initialTaskBundle.todayKey);
  const [tasks, setTasks] = useState<StudyTask[]>(initialTaskBundle.tasks);
  const [taskHistory, setTaskHistory] = useState<TaskHistoryMap>(
    initialTaskBundle.taskHistory
  );

  // Focus sessions history
  const [sessions, setSessions] = useState<FocusSessionRecord[]>(() =>
    loadState<FocusSessionRecord[]>(STORAGE_KEYS.sessions, getSeededFocusSessions())
  );

  // Daily non-repeating word puzzle memory
  const initialCompletedCount = (initialTaskBundle.taskHistory[initialTaskBundle.todayKey] ?? []).length;
  const initialTotalTasks =
    initialTaskBundle.tasks.filter((t) => !t.done).length + initialCompletedCount;

  const initialPuzzleBundle = useMemo(() => {
    const savedUsed = loadState<string[]>(STORAGE_KEYS.usedWords, []);
    const savedPuzzle = loadState<DailyPuzzleState | null>(STORAGE_KEYS.puzzleState, null);
    const result = generateOrUpdateDailyPuzzle(
      initialTaskBundle.todayKey,
      initialTotalTasks,
      savedUsed,
      savedPuzzle
    );
    const mergedUsed = Array.from(
      new Set([...savedUsed, ...result.newlyAssignedWords].map((w) => w.toUpperCase()))
    );
    return { puzzle: result.puzzle, usedWords: mergedUsed };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [usedWords, setUsedWords] = useState<string[]>(initialPuzzleBundle.usedWords);
  const [puzzleState, setPuzzleState] = useState<DailyPuzzleState>(initialPuzzleBundle.puzzle);

  // Ambient Audio State & live playback status
  const [audio, setAudio] = useState<AudioState>(() => getInitialAudioState());
  const [channelStatuses, setChannelStatuses] = useState<
    Partial<Record<SoundChannelId, ChannelPlaybackStatus>>
  >({});

  useEffect(() => {
    return audioEngine.subscribe(setChannelStatuses);
  }, []);

  // Mini-timer display size
  const [miniSizeMode, setMiniSizeMode] = useState<MiniSizeMode>(() => {
    const saved = loadState<MiniSizeMode>(STORAGE_KEYS.miniSize, 'normal');
    return saved === 'minimized' || saved === 'normal' || saved === 'maximized'
      ? saved
      : 'normal';
  });

  // Subtle inline notice banner
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 5000);
  }, []);

  // Refs to read latest local state during one-time cloud initialization
  const tasksRef = useRef(tasks);
  const sessionsRef = useRef(sessions);
  const historyRef = useRef(taskHistory);
  const miniSizeRef = useRef(miniSizeMode);
  const userRef = useRef<User | null>(user);

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);
  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);
  useEffect(() => {
    historyRef.current = taskHistory;
  }, [taskHistory]);
  useEffect(() => {
    miniSizeRef.current = miniSizeMode;
  }, [miniSizeMode]);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Subscribe to Firebase Auth changes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load or initialize cloud workspace once user signs in
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    const uid = user.uid;

    async function hydrateFromCloud() {
      setCloudSyncing(true);
      try {
        const cloud = await ensureAndLoadCloudWorkspace(
          uid,
          todayKey,
          miniSizeRef.current
        );
        if (cancelled) return;

        if (hasLegacyDemoCloudData(cloud)) {
          await resetCloudWorkspace(uid, todayKey, miniSizeRef.current);
          if (!cancelled) {
            setTasks([]);
            setSessions([]);
            setTaskHistory({});
            showNotice('Workspace reset to a fresh start. Ready for your first task!');
          }
        } else if (
          !cloud.seeded &&
          cloud.tasks.length === 0 &&
          cloud.sessions.length === 0 &&
          Object.keys(cloud.taskHistory).length === 0
        ) {
          // Initialize empty cloud workspace ready for the user's own data
          await seedCloudFromLocal(
            uid,
            todayKey,
            miniSizeRef.current,
            tasksRef.current,
            sessionsRef.current,
            historyRef.current
          );
          if (!cancelled) {
            showNotice('Cloud workspace ready for your fresh start.');
          }
        } else {
          // Daily rollover check on cloud tasks
          let hydratedTasks = cloud.tasks;
          if (cloud.lastVisitDate !== todayKey) {
            hydratedTasks = cloud.tasks
              .filter((t) => !t.done)
              .map((t) => ({ ...t, date: todayKey }));
            await updateCloudWorkspacePrefs(uid, { lastVisitDate: todayKey });
          }

          if (!cancelled) {
            setTasks(hydratedTasks);
            setSessions(cloud.sessions);
            setTaskHistory(cloud.taskHistory);
            setMiniSizeMode(cloud.miniSizeMode);
            showNotice('Synced your OdinEye memory from the cloud.');
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Cloud sync failed:', err);
          showNotice('Could not sync with cloud right now. Keeping local memory active.');
        }
      } finally {
        if (!cancelled) setCloudSyncing(false);
      }
    }

    void hydrateFromCloud();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, todayKey, showNotice]);

  // Derive active objective label
  const activeObjective = useMemo(() => {
    const active = tasks.find((t) => t.active && !t.done);
    if (active) return active.text;
    const firstOpen = tasks.find((t) => !t.done);
    return firstOpen ? firstOpen.text : 'Open study block';
  }, [tasks]);

  const activeObjectiveRef = useRef(activeObjective);
  useEffect(() => {
    activeObjectiveRef.current = activeObjective;
  }, [activeObjective]);

  // Persist tasks and taskHistory independently so Clear Done never wipes earned points
  useEffect(() => {
    saveState(STORAGE_KEYS.tasks, tasks);
  }, [tasks]);

  useEffect(() => {
    saveState(STORAGE_KEYS.taskHistory, taskHistory);
  }, [taskHistory]);

  useEffect(() => {
    saveState(STORAGE_KEYS.sessions, sessions);
  }, [sessions]);

  useEffect(() => {
    saveState(STORAGE_KEYS.miniSize, miniSizeMode);
  }, [miniSizeMode]);

  useEffect(() => {
    saveState(STORAGE_KEYS.audio, audio);
    audioEngine.sync(audio);
  }, [audio]);

  useEffect(() => {
    saveState(STORAGE_KEYS.usedWords, usedWords);
  }, [usedWords]);

  useEffect(() => {
    saveState(STORAGE_KEYS.puzzleState, puzzleState);
  }, [puzzleState]);

  // Derived today task count & puzzle unlocks (1 completed task = 1 word solve)
  const completedTodayCount = useMemo(
    () => (taskHistory[todayKey] ?? []).length,
    [taskHistory, todayKey]
  );

  const todayTotalTasksCount = useMemo(
    () => tasks.filter((t) => !t.done).length + completedTodayCount,
    [tasks, completedTodayCount]
  );

  const usedWordsRef = useRef(usedWords);
  useEffect(() => {
    usedWordsRef.current = usedWords;
  }, [usedWords]);

  // Live 30s heartbeat: auto-rollover incomplete tasks at midnight and expire puzzle after 24 hours
  useEffect(() => {
    const checkRolloverAndExpiry = () => {
      const nowMs = Date.now();
      const currentDayKey = getLocalDateKey(new Date(nowMs));

      if (currentDayKey !== todayKey) {
        const currentTasks = tasksRef.current;
        const donePrior = currentTasks.filter((t) => t.done);
        if (donePrior.length > 0) {
          setTaskHistory((prev) => {
            const bucket = [...(prev[todayKey] ?? [])];
            donePrior.forEach((t) => {
              const historyId = `${todayKey}_${t.id}`;
              if (!bucket.some((h) => h.id === t.id || h.id === historyId)) {
                bucket.push({
                  id: historyId,
                  text: t.text,
                  category: t.category,
                  points: t.category === 'personal' ? 10 : 15,
                });
              }
            });
            return { ...prev, [todayKey]: bucket };
          });
        }

        // Keep every incomplete task and roll it over to the new day
        setTasks((prev) =>
          prev
            .filter((t) => !t.done)
            .map((t) => ({ ...t, date: currentDayKey }))
        );
        saveState(STORAGE_KEYS.lastDate, currentDayKey);
        setTodayKey(currentDayKey);
        const uid = userRef.current?.uid;
        if (uid) {
          updateCloudWorkspacePrefs(uid, { lastVisitDate: currentDayKey }).catch(() => {});
        }
        showNotice('New day started — incomplete tasks carried over and a fresh Word Puzzle is ready.');
        return;
      }

      // Exact 24-hour puzzle expiration check even if dayKey hasn't changed yet
      if (puzzleState.expiresAt && nowMs >= puzzleState.expiresAt) {
        const result = generateOrUpdateDailyPuzzle(
          todayKey,
          todayTotalTasksCount,
          usedWordsRef.current,
          puzzleState,
          nowMs
        );
        if (result.expiredPrevious) {
          setPuzzleState(result.puzzle);
          if (result.newlyAssignedWords.length > 0) {
            setUsedWords((prevUsed) => {
              const next = new Set(prevUsed.map((w) => w.toUpperCase()));
              result.newlyAssignedWords.forEach((w) => next.add(w.toUpperCase()));
              return Array.from(next);
            });
          }
          showNotice('Previous puzzle expired after 24 hours — a fresh puzzle is ready.');
        }
      }
    };

    const intervalId = window.setInterval(checkRolloverAndExpiry, 30000);
    return () => window.clearInterval(intervalId);
  }, [todayKey, puzzleState, todayTotalTasksCount, showNotice]);

  // Dynamically generate/expand today's puzzle when tasks are added, rolled over, or expired
  useEffect(() => {
    const result = generateOrUpdateDailyPuzzle(
      todayKey,
      todayTotalTasksCount,
      usedWordsRef.current,
      puzzleState
    );

    if (result.newlyAssignedWords.length > 0) {
      setUsedWords((prevUsed) => {
        const next = new Set(prevUsed.map((w) => w.toUpperCase()));
        let changed = false;
        result.newlyAssignedWords.forEach((w) => {
          const up = w.toUpperCase();
          if (!next.has(up)) {
            next.add(up);
            changed = true;
          }
        });
        return changed ? Array.from(next) : prevUsed;
      });
    }

    if (
      result.expiredPrevious ||
      result.puzzle.dateKey !== puzzleState.dateKey ||
      result.puzzle.words.length !== puzzleState.words.length ||
      result.puzzle.targetTaskCount !== puzzleState.targetTaskCount ||
      result.puzzle.createdAt !== puzzleState.createdAt
    ) {
      setPuzzleState(result.puzzle);
    }
  }, [todayKey, todayTotalTasksCount, puzzleState]);

  const handleSolveWord = useCallback(
    (word: string) => {
      const upper = word.toUpperCase();
      setPuzzleState((prev) => {
        if (prev.solvedWords.includes(upper)) return prev;
        const nextSolved = [...prev.solvedWords, upper];
        if (prev.words.length > 0 && nextSolved.length >= prev.words.length) {
          showNotice('Daily word puzzle solved! Add another task to expand the grid.');
        }
        return { ...prev, solvedWords: nextSolved };
      });
      setUsedWords((prev) => (prev.includes(upper) ? prev : [...prev, upper]));
    },
    [showNotice]
  );

  const handleRevealHint = useCallback((cellKey: string) => {
    setPuzzleState((prev) => {
      if (prev.revealedCells.includes(cellKey)) return prev;
      return {
        ...prev,
        revealedCells: [...prev.revealedCells, cellKey],
        hintsUsed: prev.hintsUsed + 1,
      };
    });
  }, []);

  const puzzleUnlocksAvailable = Math.max(
    0,
    completedTodayCount - puzzleState.solvedWords.length
  );

  const remainingUniqueWords = useMemo(
    () => getRemainingUnusedWordCount(usedWords),
    [usedWords]
  );

  const handleChangeMiniSize = useCallback((mode: MiniSizeMode) => {
    setMiniSizeMode(mode);
    const uid = userRef.current?.uid;
    if (uid) {
      updateCloudWorkspacePrefs(uid, { miniSizeMode: mode }).catch(() => {});
    }
  }, []);

  const handleSignIn = useCallback(async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign-in error:', err);
      showNotice('Sign-in cancelled or blocked by browser popup settings.');
    }
  }, [showNotice]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
      showNotice('Signed out. Changes will continue saving locally.');
    } catch (err) {
      console.error('Sign-out error:', err);
    }
  }, [showNotice]);

  const handleTimerComplete = useCallback(
    (mode: TimerMode, minutes: number) => {
      const now = new Date();
      const dateKey = getLocalDateKey(now);
      const timeStr = now.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      const newRecord: FocusSessionRecord = {
        id: `s-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        date: dateKey,
        completedAt: timeStr,
        mode,
        minutes,
        objective: activeObjectiveRef.current,
      };
      setSessions((prev) => [newRecord, ...prev]);
      const uid = userRef.current?.uid;
      if (uid) {
        createCloudSession(uid, newRecord, dateKey).catch(() => {});
      }
      showNotice(`${TIMER_MODES[mode].label} complete (${minutes}m).`);
    },
    [showNotice]
  );

  const {
    timer,
    elapsedPct,
    toggle,
    reset,
    setMode,
    setDurationMinutes,
    adjustMinutes,
  } = useTimer({ onComplete: handleTimerComplete });

  // External circular-dial Document PiP window (exact OdinEye floating timer across tabs & apps)
  const [isFloatingExternal, setIsFloatingExternal] = useState(false);
  const pipDismissedForRunRef = useRef(false);
  const timerRunningRef = useRef(timer.running);
  const snapshotRef = useRef({ timer, elapsedPct, activeObjective });

  useEffect(() => {
    timerRunningRef.current = timer.running;
    snapshotRef.current = { timer, elapsedPct, activeObjective };
  }, [timer, elapsedPct, activeObjective]);

  const toggleRef = useRef(toggle);
  useEffect(() => {
    toggleRef.current = toggle;
  }, [toggle]);

  const getPiPCallbacks = useCallback(
    () => ({
      onToggleRun: () => toggleRef.current(),
      // Closing PiP via × hides ONLY the floating window; timer keeps ticking on OdinEye
      onUserClose: () => {
        pipDismissedForRunRef.current = true;
      },
      onOpenChange: (open: boolean) => {
        setIsFloatingExternal(open);
      },
    }),
    []
  );

  // Sync live countdown, ring arc, button label, and objective into the open PiP window
  useEffect(() => {
    if (floatingTimerPiP.isOpen) {
      floatingTimerPiP.update({ timer, elapsedPct, activeObjective });
    }
  }, [timer, elapsedPct, activeObjective]);

  // Reset dismissal flag when session is fully reset or completes so the next run auto-floats
  useEffect(() => {
    if (!timer.running && timer.remainingSeconds === timer.totalSeconds) {
      pipDismissedForRunRef.current = false;
    }
  }, [timer.running, timer.remainingSeconds, timer.totalSeconds]);

  // Close PiP only if the OdinEye site itself is closed
  useEffect(() => {
    const onUnload = () => floatingTimerPiP.close();
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
    };
  }, []);

  const openPiP = useCallback(
    async (opts: { auto: boolean; initialRunning?: boolean }) => {
      if (opts.auto && pipDismissedForRunRef.current) return;
      if (!opts.auto) {
        pipDismissedForRunRef.current = false;
      }
      const initialSnapshot =
        opts.initialRunning !== undefined
          ? {
              ...snapshotRef.current,
              timer: { ...snapshotRef.current.timer, running: opts.initialRunning },
            }
          : snapshotRef.current;

      const result = await floatingTimerPiP.open(initialSnapshot, getPiPCallbacks());
      if (result === 'unsupported' && !opts.auto) {
        handleChangeMiniSize('maximized');
        showNotice(
          'Open OdinEye in its own browser tab (for example, your deployed link) to launch the floating Picture-in-Picture timer.'
        );
      }
    },
    [getPiPCallbacks, handleChangeMiniSize, showNotice]
  );

  const handlePopOut = useCallback(() => {
    void openPiP({ auto: false });
  }, [openPiP]);

  // Starting the timer automatically opens the circular-dial PiP timer across tabs & apps
  // unless the user closed it with × during this run.
  const handleToggleRun = useCallback(() => {
    const willStart = !timerRunningRef.current;
    toggle();
    if (willStart && !pipDismissedForRunRef.current && !floatingTimerPiP.isOpen) {
      void openPiP({ auto: true, initialRunning: true });
    }
  }, [toggle, openPiP]);

  // Task handlers (local + Firestore sync)
  const handleToggleTask = useCallback(
    (id: string) => {
      const target = tasksRef.current.find((t) => t.id === id);
      if (!target) return;
      const nextDone = !target.done;
      const completedAt = nextDone ? todayKey : null;
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, done: nextDone, completedAt } : t))
      );

      // Keep Points Dashboard & completed history in sync without wiping cleared tasks
      setTaskHistory((prev) => {
        const dayEntries = [...(prev[todayKey] ?? [])];
        const historyId = `${todayKey}_${id}`;
        const matches = (entryId: string) => entryId === id || entryId === historyId;
        if (nextDone) {
          if (!dayEntries.some((e) => matches(e.id))) {
            dayEntries.push({
              id: historyId,
              text: target.text,
              category: target.category,
              points: target.category === 'personal' ? 10 : 15,
            });
          }
          return { ...prev, [todayKey]: dayEntries };
        }
        return {
          ...prev,
          [todayKey]: dayEntries.filter((e) => !matches(e.id)),
        };
      });

      const uid = userRef.current?.uid;
      if (uid) {
        updateCloudTaskDone(uid, id, nextDone, completedAt).catch(() => {});
        if (nextDone) {
          upsertCloudHistoryEntry(uid, todayKey, target).catch(() => {});
        } else {
          deleteCloudHistoryEntry(uid, todayKey, id).catch(() => {});
        }
      }
    },
    [todayKey]
  );

  const handleFocusTask = useCallback((id: string) => {
    const current = tasksRef.current;
    setTasks((prev) => prev.map((t) => ({ ...t, active: t.id === id })));
    const uid = userRef.current?.uid;
    if (uid) {
      setCloudTaskActiveBatch(uid, current, id).catch(() => {});
    }
  }, []);

  const handleRemoveTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    const uid = userRef.current?.uid;
    if (uid) {
      deleteCloudTask(uid, id).catch(() => {});
    }
  }, []);

  const handleAddTask = useCallback(
    (text: string, category: TaskCategory) => {
      const newTask: StudyTask = {
        id: `t${Date.now()}${Math.floor(Math.random() * 1000)}`,
        text: text.trim().slice(0, 240),
        done: false,
        active: tasksRef.current.length === 0,
        category,
        date: todayKey,
      };
      setTasks((prev) => [...prev, newTask]);
      const uid = userRef.current?.uid;
      if (uid) {
        createCloudTask(uid, newTask, todayKey).catch(() => {});
      }
    },
    [todayKey]
  );

  const handleClearDone = useCallback(() => {
    const doneIds = tasksRef.current.filter((t) => t.done).map((t) => t.id);
    setTasks((prev) => prev.filter((t) => !t.done));
    const uid = userRef.current?.uid;
    if (uid) {
      doneIds.forEach((id) => {
        deleteCloudTask(uid, id).catch(() => {});
      });
    }
  }, []);

  const handleDeleteSession = useCallback((id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    const uid = userRef.current?.uid;
    if (uid) {
      deleteCloudSession(uid, id).catch(() => {});
    }
  }, []);

  // Audio handlers
  const handleToggleMaster = useCallback(() => {
    setAudio((prev) => ({ ...prev, masterOn: !prev.masterOn }));
  }, []);

  const handleToggleChannel = useCallback((id: SoundChannelId) => {
    setAudio((prev) => {
      const nextChannels = prev.channels.map((ch) =>
        ch.id === id ? { ...ch, enabled: !ch.enabled } : ch
      );
      const justEnabled = nextChannels.find((c) => c.id === id)?.enabled ?? false;
      return {
        masterOn: justEnabled ? true : prev.masterOn,
        channels: nextChannels,
      };
    });
  }, []);

  const handleChangeVolume = useCallback((id: SoundChannelId, volume: number) => {
    setAudio((prev) => {
      const nextChannels = prev.channels.map((ch) =>
        ch.id === id
          ? { ...ch, volume, enabled: volume > 0 ? true : ch.enabled }
          : ch
      );
      return {
        masterOn: volume > 0 ? true : prev.masterOn,
        channels: nextChannels,
      };
    });
  }, []);

  const handleApplyScene = useCallback((scene: AcousticScene) => {
    setAudio((prev) => {
      if (scene === 'silence') {
        return { ...prev, masterOn: false };
      }
      const nextChannels = prev.channels.map((ch) => {
        if (scene === 'rainy-study') {
          const enabled = ch.id === 'rain' || ch.id === 'thunder' || ch.id === 'fireplace';
          const volume =
            ch.id === 'rain' ? 60 : ch.id === 'thunder' ? 30 : ch.id === 'fireplace' ? 40 : ch.volume;
          return { ...ch, enabled, volume };
        }
        if (scene === 'quiet-library') {
          const enabled = ch.id === 'library' || ch.id === 'rain';
          const volume = ch.id === 'library' ? 55 : ch.id === 'rain' ? 25 : ch.volume;
          return { ...ch, enabled, volume };
        }
        // nature-calm
        const enabled = ch.id === 'stream' || ch.id === 'waves';
        const volume = ch.id === 'stream' ? 55 : ch.id === 'waves' ? 40 : ch.volume;
        return { ...ch, enabled, volume };
      });
      return { masterOn: true, channels: nextChannels };
    });
  }, []);

  // Keyboard shortcuts (Space: Play/Pause, M: Mute/Unmute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showSplash) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase() ?? '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleRun();
      } else if (e.key === 'm' || e.key === 'M') {
        handleToggleMaster();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showSplash, handleToggleRun, handleToggleMaster]);

  // Derived today blocks & streak count
  const todayFocusBlocks = useMemo(
    () => sessions.filter((s) => s.date === todayKey && s.mode === 'focus').length,
    [sessions, todayKey]
  );

  const streakDays = useMemo(() => {
    const activeDates = new Set(
      Object.entries(taskHistory)
        .filter(([, list]) => list.length > 0)
        .map(([k]) => k)
    );
    sessions.forEach((s) => activeDates.add(s.date));
    return activeDates.size;
  }, [taskHistory, sessions]);

  return (
    <div className="min-h-screen w-full bg-light-surface text-light-on-surface flex flex-col">
      {showSplash && <SplashScreen onDone={handleSplashDone} />}
      <Header
        activeView={activeView}
        onNavigate={setActiveView}
        streakDays={streakDays}
        isRunning={timer.running}
        onPopOut={handlePopOut}
        userEmail={user?.email ?? null}
        cloudSyncing={cloudSyncing}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        puzzleUnlocksAvailable={puzzleUnlocksAvailable}
      />

      {notice && (
        <div className="max-w-[1200px] w-full mx-auto px-gutter-md md:px-page-margin pt-gutter-md">
          <div
            role="status"
            className="flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-secondary-container text-light-on-secondary-container border border-light-secondary"
          >
            <div className="flex items-center gap-gutter-xs min-w-0">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-label text-label-md">{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
              className="inline-flex items-center justify-center w-6 h-6 rounded hover:bg-light-surface-container-lowest/40 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-3 sm:px-gutter-md md:px-page-margin pt-gutter-md sm:pt-gutter-lg md:pt-gutter-xl pb-40 sm:pb-36 flex flex-col gap-gutter-lg">
        {activeView === 'timer' ? (
          <>
            <TimerStage
              timer={timer}
              elapsedPct={elapsedPct}
              activeObjective={activeObjective}
              todayFocusBlocks={todayFocusBlocks}
              onSelectMode={setMode}
              onSelectPreset={setDurationMinutes}
              onAdjustMinutes={adjustMinutes}
              onToggleRun={handleToggleRun}
              onReset={reset}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
              <StudyChecklist
                tasks={tasks}
                todayCompletedEntries={taskHistory[todayKey] ?? []}
                onToggleTask={handleToggleTask}
                onFocusTask={handleFocusTask}
                onRemoveTask={handleRemoveTask}
                onAddTask={handleAddTask}
                onClearDone={handleClearDone}
                puzzleSolvedCount={puzzleState.solvedWords.length}
                puzzleTotalWords={puzzleState.words.length}
                puzzleUnlocksAvailable={puzzleUnlocksAvailable}
                onOpenPuzzle={() => setActiveView('puzzle')}
              />

              <AcousticConsole
                audio={audio}
                channelStatuses={channelStatuses}
                onToggleMaster={handleToggleMaster}
                onToggleChannel={handleToggleChannel}
                onChangeVolume={handleChangeVolume}
                onApplyScene={handleApplyScene}
              />
            </div>
          </>
        ) : activeView === 'puzzle' ? (
          <WordPuzzle
            puzzle={puzzleState}
            todayTotalTasks={todayTotalTasksCount}
            completedTodayCount={completedTodayCount}
            remainingUniqueWords={remainingUniqueWords}
            onSolveWord={handleSolveWord}
            onRevealHint={handleRevealHint}
            onNavigate={setActiveView}
          />
        ) : (
          <FocusAnalytics
            taskHistory={taskHistory}
            sessions={sessions}
            todayKey={todayKey}
            streakDays={streakDays}
            onNavigate={setActiveView}
            onDeleteSession={handleDeleteSession}
          />
        )}
      </main>

      <FloatingMiniTimer
        timer={timer}
        elapsedPct={elapsedPct}
        activeObjective={activeObjective}
        sizeMode={miniSizeMode}
        onChangeSizeMode={handleChangeMiniSize}
        onToggleRun={handleToggleRun}
        onReset={reset}
        onPopOut={handlePopOut}
        isFloatingExternal={isFloatingExternal}
      />
    </div>
  );
}
