import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Splash } from "./pages/Splash";
import { Dashboard } from "./pages/Dashboard";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Splash />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/pulse" element={<Dashboard />} />
      </Routes>
    </BrowserRouter>
  );
}
