import { Component, type ReactNode } from 'react';
import { Translation } from 'react-i18next';
import type { TFunction } from 'i18next';

import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';

import {
  isChunkLoadError,
  reloadForNewVersion,
} from '@/common/utils/chunk-error.util';

import { ErrorScreen } from './ErrorScreen';

interface IErrorBoundaryProps {
  children?: ReactNode;
}

interface IErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<
  IErrorBoundaryProps,
  IErrorBoundaryState
> {
  public state: IErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): IErrorBoundaryState {
    if (isChunkLoadError(error.message)) reloadForNewVersion();
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught an error:\n', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <Translation>
          {(t: TFunction) => (
            <ErrorScreen
              title={t('errorPage.title')}
              text={t('errorPage.boundaryDescription')}
              details={this.state.error?.toString()}
            >
              <WoodyButton
                variant="brown"
                onClick={this.handleReload}
                label={t('errorPage.reload')}
              />
              <WoodyButton
                variant="green"
                onClick={this.handleGoHome}
                label={t('errorPage.goHome')}
              />
            </ErrorScreen>
          )}
        </Translation>
      );
    }

    return this.props.children;
  }
}
