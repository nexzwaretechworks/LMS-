import { useParams } from 'react-router-dom';
import { useVerifyCertificate } from '@als/api-client';
import { AuthShell } from '@/modules/auth/AuthShell';
import { formatDate } from '@/modules/student/common/format';

/** Public page the certificate QR code points to. Shows only what the API returns for verification. */
export default function VerifyCertificatePage() {
  const { code = '' } = useParams();
  const q = useVerifyCertificate(code);
  if (q.isPending) return <AuthShell title="Checking certificate…"><p role="status">Please wait.</p></AuthShell>;
  if (q.isError && q.error.kind === 'not_found')
    return (
      <AuthShell title="Certificate not valid" lead={`Code ${code}`}>
        <p className="als-auth-alert" role="alert">No certificate has this code.</p>
      </AuthShell>
    );
  if (q.isError)
    return (
      <AuthShell title="Couldn't check this certificate">
        <p className="als-auth-alert" role="alert">{q.error.kind === 'offline' ? 'You are offline.' : 'Please try again in a moment.'}</p>
        <button className="als-auth-btn" type="button" onClick={() => q.refetch()}>Try again</button>
      </AuthShell>
    );
  const v = q.data;
  if (!v.valid)
    return (
      <AuthShell title="Certificate not valid" lead={`Code ${code}`}>
        <p className="als-auth-alert" role="alert">
          {v.reason === 'revoked' ? 'This certificate has been withdrawn by the school.' : 'No certificate has this code.'}
        </p>
      </AuthShell>
    );
  return (
    <AuthShell title="Certificate verified ✓" lead={`Code ${code}`}>
      <p className="als-auth-note" role="status">This is a genuine ALS certificate.</p>
      <dl>
        <dt>Awarded to</dt><dd>{v.studentName}</dd>
        <dt>For</dt><dd>{v.title}</dd>
        <dt>School</dt><dd>{v.schoolName}</dd>
        <dt>Issued</dt><dd>{formatDate(v.issuedAt)}</dd>
      </dl>
    </AuthShell>
  );
}
