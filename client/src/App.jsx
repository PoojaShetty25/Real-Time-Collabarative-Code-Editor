import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import JoinRoom from "./components/JoinRoom";
import EditorRoom from "./components/EditorRoom";

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<JoinRoom />} />
          <Route path="/room/:roomId" element={<EditorRoom />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
