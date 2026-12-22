import { Globe, Instagram, Linkedin, Mail, MessageCircle, Youtube } from 'lucide-react';
import type { SocialPlatform } from '../types';

export const SOCIAL_PLATFORM_LABELS: Record<SocialPlatform, string> = {
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  whatsapp: 'WhatsApp',
  website: 'Site',
  email: 'E-mail',
};

export function SocialIcon({ platform, className = 'w-4 h-4' }: { platform: SocialPlatform; className?: string }) {
  switch (platform) {
    case 'instagram':
      return <Instagram className={className} />;
    case 'linkedin':
      return <Linkedin className={className} />;
    case 'youtube':
      return <Youtube className={className} />;
    case 'whatsapp':
      return <MessageCircle className={className} />;
    case 'email':
      return <Mail className={className} />;
    case 'website':
    default:
      return <Globe className={className} />;
  }
}
