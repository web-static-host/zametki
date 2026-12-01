import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

/**
 * Ловит ошибки рендера в React-дереве. Без этого ошибка в любом компоненте
 * приводит к чёрному экрану — React просто размонтирует всё дерево.
 *
 * Здесь мы показываем простую страницу ошибки с инфой и кнопкой перезагрузки.
 * Ошибка также логируется в console.error (попадает в logcat через Capacitor/Console).
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, errorInfo: null };

  static getDerivedStateFromError(error: Error): State {
    return { error, errorInfo: null };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Логируем подробно: stack и componentStack. Видно в adb logcat.
    console.error('[ErrorBoundary] caught error:', error?.message);
    console.error('[ErrorBoundary] error stack:', error?.stack);
    console.error('[ErrorBoundary] component stack:', errorInfo?.componentStack);
    this.setState({ errorInfo });
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: '#070d12',
            color: '#e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            fontFamily: 'system-ui, sans-serif',
            textAlign: 'center',
            gap: '16px',
          }}
        >
          <div style={{ fontSize: '48px' }}>⚠️</div>
          <div style={{ fontSize: '20px', fontWeight: 700 }}>Что-то пошло не так</div>
          <div style={{ fontSize: '13px', color: '#94a3b8', maxWidth: '320px' }}>
            Приложение столкнулось с непредвиденной ошибкой. Попробуйте перезагрузить.
          </div>
          {this.state.error.message && (
            <pre
              style={{
                fontSize: '11px',
                color: '#fca5a5',
                background: 'rgba(239,68,68,0.1)',
                padding: '12px',
                borderRadius: '12px',
                maxWidth: '90%',
                maxHeight: '200px',
                overflow: 'auto',
                textAlign: 'left',
                whiteSpace: 'pre-wrap',
              }}
            >
              {this.state.error.message}
            </pre>
          )}
          <button
            type="button"
            onClick={() => {
              // Перезагружаем webview — самый надёжный способ восстановления
              window.location.reload();
            }}
            style={{
              background: 'linear-gradient(to bottom right, #2dd4bf, #0891b2)',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '12px',
              fontWeight: 700,
              fontSize: '14px',
              cursor: 'pointer',
              marginTop: '8px',
            }}
          >
            Перезагрузить
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
