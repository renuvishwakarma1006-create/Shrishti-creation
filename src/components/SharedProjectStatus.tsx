import { Button, Container, EmptyState, Spinner } from '@/components/ui';
import { useRouter } from '@/lib/router';
import { useLang } from '@/lib/i18n';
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
  const { tr } = useLang();
  const browse = <Button variant="coral" onClick={() => navigate('/services')}>{tr('Browse services')}</Button>;
  const noun = tr(kind === 'preview' ? 'preview link' : 'design link');

  if (state.status === 'ready') return null;

  if (state.status === 'loading') {
    return (
      <Container className="min-h-[50vh] py-24">
        <Spinner label={tr('Loading the saved design…')} />
      </Container>
    );
  }

  if (state.status === 'invalid') {
    return (
      <Container className="py-24">
        <EmptyState
          title={tr('This {noun} is not valid.', { noun })}
          text={tr('The link looks incomplete or mistyped. Please ask for the full link to be copied again, or contact the studio for a new one.')}
          action={browse}
        />
      </Container>
    );
  }

  if (state.status === 'not-found') {
    return (
      <Container className="py-24">
        <EmptyState
          title={tr('This {noun} is not available.', { noun })}
          text={tr('No saved design matches this link. The design may have been removed, or the link was copied incompletely.')}
          action={browse}
        />
      </Container>
    );
  }

  return (
    <Container className="py-24">
      <EmptyState
        title={tr('We could not load this design right now.')}
        text={tr('Please check your connection and try again. If it keeps happening, contact the studio on WhatsApp. ({message})', { message: state.message })}
        action={
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button variant="coral" onClick={retry}>{tr('Try again')}</Button>
            <Button variant="outline" onClick={() => navigate('/services')}>{tr('Browse services')}</Button>
          </div>
        }
      />
    </Container>
  );
}
