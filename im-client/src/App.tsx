import { useEffect, useState } from "react";

import { useAppLifecycle } from "./features/app-lifecycle/useAppLifecycle";
import { loadClientConfig } from "./features/client-config/api";
import type { ClientConfig } from "./features/client-config/types";
import { useAuthSession } from "./features/login/hooks/useAuthSession";
import { AuthenticatedPage } from "./routes/AuthenticatedPage";
import { LoginPage } from "./routes/LoginPage";

export function App() {
  const [config, setConfig] = useState<ClientConfig | null>(null);
  const [isConfigLoading, setIsConfigLoading] = useState(true);
  const [hasConfigError, setHasConfigError] = useState(false);
  const {
    session,
    savedUsers,
    credentialWarning,
    authenticateWithPassword,
    registerAccount,
    loginSavedUser,
    refreshSession,
    isLoadingSavedUsers,
    isLoggingOut,
    logout,
    cleanupBeforeAppClose,
  } = useAuthSession(config?.apiBaseUrl ?? "");
  useAppLifecycle(cleanupBeforeAppClose, session !== null);

  useEffect(() => {
    let isMounted = true;
    void loadClientConfig()
      .then((loadedConfig) => {
        if (isMounted) {
          setConfig(loadedConfig);
        }
      })
      .catch(() => {
        if (isMounted) {
          setHasConfigError(true);
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsConfigLoading(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, []);

  if (isConfigLoading) {
    return <main className="status-page">正在加载客户端配置...</main>;
  }
  if (hasConfigError || !config) {
    return <main className="status-page">客户端配置无效，请修正后重新启动 Whisper</main>;
  }
  if (session) {
    return (
      <AuthenticatedPage
        key={config.apiBaseUrl + ":" + session.userId}
        apiBaseUrl={config.apiBaseUrl}
        session={session}
        refreshSession={refreshSession}
        isLoggingOut={isLoggingOut}
        onLogout={() => void logout()}
      />
    );
  }
  return (
    <LoginPage
      savedUsers={savedUsers}
      credentialWarning={credentialWarning}
      isLoadingSavedUsers={isLoadingSavedUsers}
      onPasswordLogin={authenticateWithPassword}
      onSavedUserLogin={loginSavedUser}
      onRegister={registerAccount}
    />
  );
}
