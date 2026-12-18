import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="content" data-testid="not-found">
      <div className="srv-box" style={{ margin: 20 }}>
        <h3>404 - File or directory not found.</h3>
        <p>The resource you requested could not be located. It may have moved, been renamed, or be temporarily offline.</p>
      </div>
      <p style={{ padding: '0 20px' }}><Link href="/">Return to Dealer Hub home</Link></p>
    </div>
  );
}
