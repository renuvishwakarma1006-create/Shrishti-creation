import { MessageCircle } from 'lucide-react';
import { useCatalog } from '@/lib/store';
import { whatsappLink } from '@/lib/whatsapp';
import { Container, Eyebrow, LinkButton, Section } from '@/components/ui';

/** My Orders. Order lookup by private link opens when online ordering is switched on; until then it points to WhatsApp. */
export default function OrdersPage() {
  const { database } = useCatalog();
  return (
    <Section className="pb-20 pt-12 sm:pt-16"><Container className="max-w-2xl" >
      <div data-testid="orders-page">
        <Eyebrow>My orders</Eyebrow>
        <h1 className="font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">Track your order.</h1>
        <p className="mt-5 text-sm leading-7 text-[#686a70]">There is no account to create. After you send an enquiry the studio replies with a quotation, and your order gets a private link you can open here and on WhatsApp. Online order tracking is being switched on; until then, message the studio with your name and phone number and we will tell you where your order stands.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <LinkButton variant="whatsapp" href={whatsappLink(database.settings, `Hello ${database.settings.studioName}, I would like an update on my order.`)} external><MessageCircle size={16} /> Ask on WhatsApp</LinkButton>
          <LinkButton variant="outline" href="/quote">Send a new enquiry</LinkButton>
        </div>
      </div>
    </Container></Section>
  );
}
