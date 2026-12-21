import type copy from './home-copy.json';
import { APP_STORE_URL, DISCORD_URL, GITHUB_URL } from './site';

type CopyField = keyof typeof copy;
type Faq = {
  question: CopyField;
  answer: CopyField;
  links?: { field: CopyField; href: string }[];
};

export const faqs: Faq[] = [
  { question: 'faqFreeQuestion', answer: 'faqFreeAnswer' },
  { question: 'faqTrailersQuestion', answer: 'faqTrailersAnswer', links: [{ field: 'faqTrailersLink', href: '/features/#trailers-before-playback' }] },
  { question: 'faqInfuseQuestion', answer: 'faqInfuseAnswer', links: [{ field: 'faqInfuseLink', href: '/infuse-alternative/' }] },
  { question: 'faqPlayersQuestion', answer: 'faqPlayersAnswer', links: [{ field: 'faqPlayersLink', href: '/apple-tv-media-players/#native-player' }] },
  { question: 'faqLiveQuestion', answer: 'faqLiveAnswer', links: [{ field: 'faqLiveLink', href: '/live-tv/' }] },
  { question: 'faqServerQuestion', answer: 'faqServerAnswer' },
  { question: 'faqPrivacyQuestion', answer: 'faqPrivacyAnswer', links: [{ field: 'faqPrivacyLink', href: '/privacy/' }] },
  { question: 'faqInstallQuestion', answer: 'faqInstallAnswer', links: [
    { field: 'faqStoreLink', href: APP_STORE_URL }, { field: 'faqMacLink', href: '/mac/' },
    { field: 'faqBetaLink', href: '/testflight/' },
  ] },
  { question: 'faqDevicesQuestion', answer: 'faqDevicesAnswer' },
  { question: 'faqSiloQuestion', answer: 'faqSiloAnswer', links: [{ field: 'faqSiloLink', href: '/silo/' }] },
  { question: 'faqDataQuestion', answer: 'faqDataAnswer', links: [{ field: 'faqDataLink', href: '/features/#can-i-use-less-data' }] },
  { question: 'faqVersionsQuestion', answer: 'faqVersionsAnswer' },
  { question: 'faqProfilesQuestion', answer: 'faqProfilesAnswer' },
  { question: 'faqSubscriptionsQuestion', answer: 'faqSubscriptionsAnswer' },
  { question: 'faqCommunityQuestion', answer: 'faqCommunityAnswer', links: [{ field: 'faqCommunityLink', href: DISCORD_URL }] },
  { question: 'faqIssuesQuestion', answer: 'faqIssuesAnswer', links: [{ field: 'faqIssuesLink', href: `${GITHUB_URL}/issues` }] },
];
