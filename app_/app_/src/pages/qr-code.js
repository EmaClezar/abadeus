import Layout from '@/components/Layout';
import PageHead from '@/components/PageHead';
import Icon from '@/components/Icon';

export default function QrCode() {
  return (
    <Layout title="QR Code">
      <PageHead
        eyebrow="Acesso rápido"
        title="QR Code"
        subtitle="Visualize ou baixe o QR Code disponibilizado."
      />

      <section className="panel panel-pad" style={{ maxWidth: 560, textAlign: 'center' }}>
        <img
          src="/qr-code.png"
          alt="QR Code disponibilizado"
          width="350"
          height="350"
          style={{ display: 'block', width: '100%', maxWidth: 350, height: 'auto', margin: '0 auto 24px' }}
        />
        <a className="btn btn-primary" href="/qr-code.png" download="qr-code.png">
          <Icon name="download" />
          Baixar QR Code
        </a>
      </section>
    </Layout>
  );
}
