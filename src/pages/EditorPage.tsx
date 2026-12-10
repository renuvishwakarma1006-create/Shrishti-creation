import { useCallback } from 'react';
import DesignEditor from '@/components/DesignEditor';
import { Button, Container, EmptyState } from '@/components/ui';
import { useRouter } from '@/lib/router';
import { findProduct, findTemplate, useCatalog } from '@/lib/store';
import type { DesignProject } from '@/lib/types';

/**
 * Route wrapper for the Fabric.js editor. The editor itself is a full-screen shell, so this route
 * deliberately renders outside the marketing layout. When the customer chooses "Continue", the
 * saved project's share token is handed to the enquiry route.
 */
export default function EditorPage({ templateId }: { templateId: string }) {
  const { database } = useCatalog();
  const { navigate } = useRouter();
  const template = findTemplate(database, templateId);

  const handleContinue = useCallback(
    (payload: { project: DesignProject }) => {
      navigate(`/enquiry/${payload.project.shareToken}`);
    },
    [navigate],
  );

  if (!template) {
    return (
      <Container className="py-24">
        <EmptyState
          title="That template is not available."
          text="It may have been deactivated in the studio dashboard. Browse the active templates instead."
          action={<Button variant="coral" onClick={() => navigate('/templates')}>Browse all templates</Button>}
        />
      </Container>
    );
  }

  return (
    <DesignEditor
      template={template}
      product={findProduct(database, template.productId)}
      onClose={() => navigate(`/templates/${template.id}`)}
      onContinue={handleContinue}
    />
  );
}
