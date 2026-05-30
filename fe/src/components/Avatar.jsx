import { useEffect, useState } from 'react';
import { initialsFromHandle, proxiedImageUrl } from '../api/client.js';

/**
 * Avatar tròn: ảnh profile qua BE `/api/image-proxy` (CDN không cho hotlink từ FE).
 * @param {'sm' | 'xl'} size
 */
export default function Avatar({ url, handle, size = 'sm', className = '' }) {
  const resolved = url ? proxiedImageUrl(url) : '';
  const [showImg, setShowImg] = useState(Boolean(resolved));
  useEffect(() => {
    setShowImg(Boolean(resolved));
  }, [resolved, handle]);

  const box = size === 'xl' ? 'avatar-xl' : 'avatar-sm';
  return (
    <div className={`${box} ${className}`.trim()} aria-hidden>
      {!resolved || !showImg ? (
        initialsFromHandle(handle)
      ) : (
        <img
          src={resolved}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setShowImg(false)}
          className="avatar-img-fill"
        />
      )}
    </div>
  );
}
