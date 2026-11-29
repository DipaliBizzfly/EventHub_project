import React, { useEffect, useState } from 'react';

export const profileImageKey = (userId) => `eventhub.profile-image.${userId}`;

export const saveProfileImageLocally = (userId, imageData) => {
  if (!userId) throw new Error('This account could not be identified.');
  const key = profileImageKey(userId);
  if (imageData) window.localStorage.setItem(key, imageData);
  else window.localStorage.removeItem(key);
  window.dispatchEvent(new CustomEvent('eventhub-profile-image-change', {
    detail: { userId: String(userId), imageData: imageData || '' }
  }));
};

export const ProfileAvatar = ({ user, className = '', size = 38, fallback }) => {
  const userId = user?.id;
  const [imageData, setImageData] = useState(() => {
    if (!userId || typeof window === 'undefined') return '';
    try { return window.localStorage.getItem(profileImageKey(userId)) || ''; }
    catch { return ''; }
  });

  useEffect(() => {
    if (!userId) {
      setImageData('');
      return undefined;
    }
    const refresh = (event) => {
      if (!event?.detail || String(event.detail.userId) === String(userId)) {
        try { setImageData(window.localStorage.getItem(profileImageKey(userId)) || ''); }
        catch { setImageData(''); }
      }
    };
    window.addEventListener('eventhub-profile-image-change', refresh);
    window.addEventListener('storage', refresh);
    refresh();
    return () => {
      window.removeEventListener('eventhub-profile-image-change', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [userId]);

  const initials = fallback || user?.full_name?.trim().split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase() || 'EH';
  return (
    <div className={`profile-avatar ${className}`.trim()} style={{ width: size, height: size }} aria-label={`${user?.full_name || 'User'} profile image`}>
      {imageData ? <img src={imageData} alt="" /> : <span>{initials}</span>}
    </div>
  );
};
