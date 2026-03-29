import { Component, type ReactNode } from "react";

const IS_DEV = import.meta.env.DEV;

interface Props {
  children: ReactNode;
  name?: string;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(
      `[ErrorBoundary${this.props.name ? `: ${this.props.name}` : ""}]`,
      error,
      info.componentStack
    );
  }

  render() {
    if (this.state.error) {
      if (!IS_DEV) {
        return (
          <div className="p-5 text-body">
            Something went wrong. Please try again.
          </div>
        );
      }

      return (
        <div className="m-4 rounded-xl glass border-danger/20 p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-danger">
            {this.props.name && (
              <span className="rounded-lg bg-danger/10 px-1.5 py-0.5 text-xs font-mono">
                {this.props.name}
              </span>
            )}
            <span>Component Error</span>
            <button
              className="ml-auto text-xs text-body hover:text-bright transition-all duration-200 cursor-pointer"
              onClick={() => this.setState({ error: null })}
            >
              Retry
            </button>
          </div>
          <div className="mt-2 text-sm text-danger/80">{this.state.error.message}</div>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs text-dim">Stack trace</summary>
            <pre className="mt-1 overflow-auto text-xs text-dim font-mono leading-relaxed">
              {this.state.error.stack}
            </pre>
          </details>
        </div>
      );
    }
    return this.props.children;
  }
}
