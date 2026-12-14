import '@canva/app-ui-kit/styles.css';
import { AppUiProvider } from '@canva/app-ui-kit';
import { prepareDesignEditor } from '@canva/intents/design';
import { createRoot } from 'react-dom/client';
import { App } from './intents/design_editor/app';

prepareDesignEditor({
  render() {
    const root = createRoot(document.getElementById('root') as Element);
    root.render(
      <AppUiProvider>
        <App />
      </AppUiProvider>,
    );
  },
});
