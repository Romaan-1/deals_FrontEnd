import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Modal } from './ui';
import PromoDetails from './PromoDetails';
import PromoButtons from './PromoButtons';
import SharePanel from './SharePanel';

// Вікно «Деталі акції»: велике фото, умови, термін дії, перехід до закладу та «Поділитися»
function PromoModal({ promo, onClose, isFavorite, onToggleFavorite, showPlace = true, expired = false, startSharing = false }) {
  const [shareOpen, setShareOpen] = useState(startSharing);

  const footer = (
    <>
      {shareOpen && <SharePanel promo={promo} />}
      <PromoButtons
        promo={promo}
        expired={expired}
        isFavorite={isFavorite}
        onToggleFavorite={onToggleFavorite}
        shareOpen={shareOpen}
        onToggleShare={() => setShareOpen((v) => !v)}
      />
    </>
  );

  // Портал у body: картка має transform при наведенні, і вікно всередині неї «з'їжджало» б
  return createPortal(
    <Modal open title={promo.title || 'Акційна пропозиція'} onClose={onClose} footer={footer}>
      <PromoDetails promo={promo} expired={expired} onExpire={onClose} showPlace={showPlace} />
    </Modal>,
    document.body
  );
}

export default PromoModal;