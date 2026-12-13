import React, { Component } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { GameProvider } from './context/GameContext';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { Round1QuizPage } from './pages/Round1QuizPage';
import { Round3Page } from './pages/Round3Page';
import { ResultPage } from './pages/ResultPage';
import { AdminPage } from './pages/AdminPage';

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#090414] text-white flex items-center justify-center p-6">
          <div className="max-w-lg w-full glass-panel-pink rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-3xl text-[#ff2a85]">UI Render Error</h2>
            <p className="text-sm font-mono-tech text-rose-300 break-words">
              {this.state.error.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ error: null });
                window.location.href = '/';
              }}
              className="vice-btn-cyan px-4 py-2 rounded-xl text-sm font-bold cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const PageWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <motion.div
    initial={{ opacity: 0.01 }}
    animate={{ opacity: 1 }}
    transition={{ duration: 0.22 }}
  >
    {children}
  </motion.div>
);

const AnimatedRoutes: React.FC = () => {
  const location = useLocation();

  return (
    <Routes location={location} key={location.pathname}>
      <Route
        path="/"
        element={
          <PageWrapper>
            <HomePage />
          </PageWrapper>
        }
      />
      <Route
        path="/login"
        element={
          <PageWrapper>
            <LoginPage />
          </PageWrapper>
        }
      />
      <Route
        path="/round1"
        element={
          <PageWrapper>
            <Round1QuizPage />
          </PageWrapper>
        }
      />
      <Route
        path="/round3"
        element={
          <PageWrapper>
            <Round3Page />
          </PageWrapper>
        }
      />
      <Route
        path="/dashboard"
        element={
          <PageWrapper>
            <DashboardPage />
          </PageWrapper>
        }
      />
      <Route
        path="/result"
        element={
          <PageWrapper>
            <ResultPage />
          </PageWrapper>
        }
      />
      <Route
        path="/admin"
        element={
          <PageWrapper>
            <AdminPage />
          </PageWrapper>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export function App() {
  return (
    <GameProvider>
      <BrowserRouter>
        <AppErrorBoundary>
          <AnimatedRoutes />
        </AppErrorBoundary>
      </BrowserRouter>
    </GameProvider>
  );
}

export default App;
