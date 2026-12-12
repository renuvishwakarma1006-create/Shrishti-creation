import { Button, Container, EmptyState, Spinner } from '@/components/ui';
import { useRouter } from '@/lib/router';
import type { SharedProjectState } from '@/lib/useSharedProject';

/**
 * Loading / invalid / not-found / error screens shared by the preview and enquiry routes while a
 * saved design is resolved from its share token. Renders nothing once the design is ready.
 */
export function SharedProjectStatus({
  state,
  retry,
  kind,
}: {
  state: SharedProjectState;
  retry: () => void;
  kind: 'preview' | 'enquiry';
}) {
  const { navigate } = useRouter();
  const browse = <Button variant="coral" onClick={() => navigate('/templates')}>Browse templates</Button>;
  const noun = kind === 'preview' ? 'preview link' : 'design link';

  if (state.status === 'ready') return null;

  if (state.status === 'loading') {
    return (
      <Container className="min-h-[50vh] py-24">
        <Spinner label="Loading the saved design…" />
      </Container>
    );
  }

  if (state.status === 'invalid') {
    return (
      <Container className="py-24">
        <EmptyState
          title={`This ${noun} is not valid.`}
          text="The link looks incomplete or mistyped. Please ask for the full link to be copied again, or start a new design from a template."
          action={browse}
        />
      </Container>
    );
  }

  if (state.status === 'not-found') {
    return (
      <Container className="py-24">
        <EmptyState
          title={`This ${noun} is not available.`}
          text="No saved design matches this link. The design may have been removed, or the link was copied incompletely."
          action={browse}
        />
      </Container>
    );
  }

  return (
    <Container className="py-24">
      <EmptyState
        title="We could not load this design right now."
        text={`Please check your connection and try again. If it keeps happening, contact the studio on WhatsApp. (${state.message})`}
        action={
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button variant="coral" onClick={retry}>Try again</Button>
            <Button variant="outline" onClick={() => navigate('/templates')}>Browse templates</Button>
          </div>
        }
      />
    </Container>
  );
}
