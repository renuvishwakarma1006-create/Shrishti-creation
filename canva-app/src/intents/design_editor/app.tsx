import { Button, FormField, Rows, Text, TextInput, Title } from '@canva/app-ui-kit';
import { getDesignMetadata } from '@canva/design';
import { requestOpenExternalUrl } from '@canva/platform';
import { useState } from 'react';
import { buildWhatsAppUrl } from '../../whatsapp';

/** Side panel: one button that opens the studio WhatsApp with the design name ready. Nothing is sent until the customer presses send in WhatsApp. */
export function App() {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const send = async () => {
    setBusy(true);
    setMessage('');
    try {
      let designTitle = '';
      try { designTitle = (await getDesignMetadata()).title ?? ''; } catch { /* title is optional */ }
      const result = await requestOpenExternalUrl({ url: buildWhatsAppUrl({ designTitle, customerName: name, note }) });
      if (result.status === 'aborted') setMessage('WhatsApp was not opened. Press the button again when you are ready.');
    } catch {
      setMessage('We could not open WhatsApp. Please try again.');
    }
    setBusy(false);
  };

  return (
    <div style={{ padding: 16 }}>
      <Rows spacing="2u">
        <Title size="small">Send your design to Shrishti</Title>
        <Text size="small">Finished? Press the button and WhatsApp opens with your message ready for Shrishti Creation Point. Then share your design link in the chat.</Text>
        <FormField label="Your name (optional)" control={(props) => <TextInput {...props} value={name} onChange={setName} />} />
        <FormField label="Quantity or details (optional)" control={(props) => <TextInput {...props} value={note} onChange={setNote} />} />
        <Button variant="primary" onClick={() => void send()} loading={busy} stretch>Send my design on WhatsApp</Button>
        {message ? <Text size="small" tone="critical">{message}</Text> : null}
      </Rows>
    </div>
  );
}
