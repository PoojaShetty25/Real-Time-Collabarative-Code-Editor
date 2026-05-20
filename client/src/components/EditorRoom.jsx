import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Editor from "@monaco-editor/react";
import { useSocket } from "../hooks/useSocket";
import { debounce } from "../utils/debounce";
import { useTheme } from "../context/ThemeContext";

const AVATAR_COLORS = [
  "#5b7bd7", "#d75b8a", "#5bc7a0", "#c9a14e",
  "#9b6dd7", "#d7815b", "#5bbdd7", "#7dd75b",
];

function getInitials(name) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function getAvatarColor(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export default function EditorRoom() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  const userName = sessionStorage.getItem("userName");
  const userId = sessionStorage.getItem("userId");

  useEffect(() => {
    if (!roomId || !userId || !userName) navigate("/", { replace: true });
  }, []);

  const { socketRef, safeEmit } = useSocket();
  const socket = socketRef.current;

  const [users, setUsers] = useState([]);
  const [language, setLanguage] = useState("javascript");
  const [typing, setTyping] = useState("");
  const [outPut, setOutPut] = useState("");
  const [userInput, setUserInput] = useState("");
  const [running, setRunning] = useState(false);
  const [copyMsg, setCopyMsg] = useState("");
  const [connected, setConnected] = useState(false);

  const editorRef = useRef(null);
  const lastKnownCode = useRef("// start coding here\n");
  const runTimeoutRef = useRef(null);

  const sendCodeUpdate = useRef(
    debounce((code) => {
      if (code !== lastKnownCode.current) {
        lastKnownCode.current = code;
        safeEmit("codeChange", { roomId, code });
        safeEmit("typing", { roomId, userId });
      }
    }, 200)
  ).current;

  useEffect(() => {
    if (!socket) return;

    const onConnect = () => {
      setConnected(true);
      socket.emit("join", { roomId, userName, userId });
    };

    socket.on("userJoined", (list) => setUsers(list));

    socket.on("codeUpdate", (newCode) => {
      if (!editorRef.current) return;
      if (newCode === lastKnownCode.current) return;

      const ed = editorRef.current;
      const pos = ed.getPosition();

      ed.executeEdits("", [
        {
          range: ed.getModel().getFullModelRange(),
          text: newCode,
        },
      ]);

      ed.setPosition(pos);
      lastKnownCode.current = newCode;
    });

    socket.on("languageUpdate", setLanguage);

    socket.on("userTyping", (name) => {
      setTyping(`${name.slice(0, 12)} is typing...`);
      setTimeout(() => setTyping(""), 1200);
    });

    socket.on("codeResponse", (res) => {
      clearTimeout(runTimeoutRef.current);
      setRunning(false);

      // For compiled languages (Java, C++), show compile errors if present
      const compileOutput = res?.compile?.output || "";
      const compileCode = res?.compile?.code;
      const runOutput = res?.run?.output || "";

      if (compileCode !== 0 && compileCode != null && compileOutput) {
        setOutPut(compileOutput);
      } else {
        setOutPut(runOutput || compileOutput);
      }
    });

    socket.on("inputUpdate", (value) => {
      setUserInput(value);
    });

    socket.on("disconnect", () => setConnected(false));

    if (!socket.connected) {
      socket.connect();
      socket.once("connect", onConnect);
    } else onConnect();

    return () => {
      socket.off("userJoined");
      socket.off("codeUpdate");
      socket.off("languageUpdate");
      socket.off("userTyping");
      socket.off("codeResponse");
      socket.off("inputUpdate");
      socket.off("disconnect");
    };
  }, []);

  const handleEditorMount = (ed) => {
    editorRef.current = ed;
    ed.setValue(lastKnownCode.current);
    ed.onDidChangeModelContent(() => {
      sendCodeUpdate(ed.getValue());
    });
  };

  const copyRoom = async () => {
    await navigator.clipboard.writeText(roomId);
    setCopyMsg("Copied!");
    setTimeout(() => setCopyMsg(""), 1500);
  };

  const leaveRoom = () => {
    safeEmit("leaveRoom");
    navigate("/", { replace: true });
  };

  const runCode = () => {
    setRunning(true);
    setOutPut("");

    clearTimeout(runTimeoutRef.current);
    runTimeoutRef.current = setTimeout(() => {
      setRunning(false);
      setOutPut("Error: execution timed out. Please try again.");
    }, 15000);

    safeEmit("compileCode", {
      code: editorRef.current?.getValue() ?? "",
      roomId,
      language,
      version: "*",
      input: userInput,
    });
  };

  const langLabel = { javascript: "JavaScript", python: "Python", java: "Java", cpp: "C++" };

  return (
    <div className="editor-root">
      {/* ── Top Header Bar ── */}
      <header className="editor-header">
        <div className="header-left">
          <span className="header-logo">
            <span className="logo-mark">&lt;/&gt;</span>
            Edito
          </span>
          <span className="header-sep" />
          <span className="header-room-label">Room</span>
          <button className="header-room-id" onClick={copyRoom}>
            {roomId.slice(0, 8)}…
            <span className="copy-icon">📋</span>
          </button>
          {copyMsg && <span className="header-copied">{copyMsg}</span>}
        </div>

        <div className="header-center">
          {typing && <span className="header-typing">{typing}</span>}
        </div>

        <div className="header-right">
          <div className="header-avatars">
            {users.slice(0, 5).map((u) => (
              <div
                key={u.userId}
                className="avatar-circle"
                style={{ background: getAvatarColor(u.name) }}
                title={u.name}
              >
                {getInitials(u.name)}
              </div>
            ))}
            {users.length > 5 && (
              <div className="avatar-circle avatar-more">+{users.length - 5}</div>
            )}
          </div>
          <span className={"conn-dot " + (connected ? "online" : "offline")} />
          <button
            className="theme-toggle"
            onClick={toggleTheme}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
              </svg>
            )}
          </button>
          <button className="header-leave" onClick={leaveRoom}>Leave</button>
        </div>
      </header>

      <div className="editor-body">
        {/* ── Sidebar ── */}
        <aside className="editor-sidebar">
          <div className="sidebar-section">
            <h3 className="side-heading">Collaborators</h3>
            <ul className="user-list">
              {users.map((u) => (
                <li key={u.userId} className="user-pill">
                  <div
                    className="avatar-sm"
                    style={{ background: getAvatarColor(u.name) }}
                  >
                    {getInitials(u.name)}
                  </div>
                  <span className="name">{u.name}</span>
                  {u.userId === userId && (
                    <span className="you-badge">you</span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="sidebar-section">
            <h3 className="side-heading">Language</h3>
            <select
              className="lang-select"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                safeEmit("languageChange", { roomId, language: e.target.value });
              }}
            >
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
              <option value="java">Java</option>
              <option value="cpp">C++</option>
            </select>
          </div>

          <div className="sidebar-section">
            <h3 className="side-heading">Room ID</h3>
            <div className="room-id-display">{roomId}</div>
            <button className="side-btn" onClick={copyRoom}>
              {copyMsg || "Copy Room ID"}
            </button>
          </div>

          <button className="leave-btn" onClick={leaveRoom}>
            Leave Room
          </button>
        </aside>

        {/* ── Main Editor Area ── */}
        <main className="editor-main">
          {/* Toolbar */}
          <div className="editor-toolbar">
            <div className="toolbar-left">
              <span className="toolbar-file-icon">📄</span>
              <span className="toolbar-filename">main.{language === "javascript" ? "js" : language === "python" ? "py" : language === "java" ? "java" : "cpp"}</span>
              <span className="toolbar-lang-badge">{langLabel[language]}</span>
            </div>
            <div className="toolbar-right">
              <button
                className="run-btn"
                onClick={runCode}
                disabled={running}
              >
                <span className="run-icon">{running ? "⏳" : "▶"}</span>
                {running ? "Running…" : "Run Code"}
              </button>
            </div>
          </div>

          {/* Monaco editor */}
          <div className="code-editor-box">
            <Editor
              height="100%"
              defaultLanguage={language}
              language={language}
              theme={theme === "dark" ? "vs-dark" : "vs"}
              onMount={handleEditorMount}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                automaticLayout: true,
                smoothScrolling: true,
                scrollBeyondLastLine: false,
                padding: { top: 12 },
                lineNumbersMinChars: 3,
                renderLineHighlight: "gutter",
              }}
            />
          </div>

          {/* Input + Output console */}
          <div className="console-section">
            <div className="console-pane">
              <div className="console-label">Input</div>
              <textarea
                className="console-input"
                placeholder="stdin…"
                value={userInput}
                onChange={(e) => {
                  const value = e.target.value;
                  setUserInput(value);
                  safeEmit("inputChange", { roomId, input: value });
                }}
              />
            </div>
            <div className="console-pane">
              <div className="console-label">Output</div>
              <textarea
                className="console-output"
                readOnly
                placeholder="stdout…"
                value={outPut}
              />
            </div>
          </div>
        </main>
      </div>

      {/* ── Status Bar ── */}
      <footer className="status-bar">
        <span className="status-item">
          <span className={"status-dot " + (connected ? "online" : "offline")} />
          {connected ? "Connected" : "Disconnected"}
        </span>
        <span className="status-item">{langLabel[language]}</span>
        <span className="status-item">{users.length} user{users.length !== 1 ? "s" : ""} online</span>
      </footer>
    </div>
  );
}
