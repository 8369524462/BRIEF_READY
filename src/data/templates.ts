export interface ExampleTemplate {
  id: string;
  label: string;
  projectName: string;
  projectType: string;
  clientRequest: string;
  sampleFollowUp: string;
}

export const PROJECT_TYPES = [
  'Website',
  'E-commerce Store',
  'Mobile App',
  'SaaS Dashboard',
  'Custom Software',
  'Branding & Landing Page',
] as const;

export const SUPPORTED_LANGUAGES = [
  'English',
  'Hindi',
  'Spanish',
  'French',
  'German',
] as const;

export const EXAMPLE_TEMPLATES: ExampleTemplate[] = [
  {
    id: 'vague-website',
    label: 'Vague Website',
    projectName: 'Online Shopping Support System',
    projectType: 'Website',
    clientRequest:
      'We need an Online Shopping Support System. The landing page UI should be more interactive and use blue and red color in the background. Make it modern and launch it quickly.',
    sampleFollowUp:
      'Update from client: We also need a live order tracking widget on the landing page, admin login with two-factor authentication, and a dark mode toggle. Please remove the red background and use navy blue with slate gray instead. Deadline is strictly within 3 weeks.',
  },
  {
    id: 'ecommerce-store',
    label: 'E-commerce Store',
    projectName: 'Artisan Roastery Storefront',
    projectType: 'E-commerce Store',
    clientRequest:
      'Hi! Looking to build an online store for our specialty coffee brand. Customers should browse roasts, pick grind size, subscribe monthly, and pay online. We want fast checkout, inventory alerts for our team, and a blog for brewing guides. Let us know when you can start!',
    sampleFollowUp:
      'Follow-up: Subscription should support bi-weekly and monthly cadences with pause/skip controls. We also need GST invoice PDFs automatically emailed after Stripe payment, and wholesale B2B pricing tiers for cafes.',
  },
  {
    id: 'mobile-app',
    label: 'Mobile App',
    projectName: 'Neighborhood Clinic Booking App',
    projectType: 'Mobile App',
    clientRequest:
      'Need a mobile app for patients to book doctor appointments, receive reminders, and view lab reports. Doctors should see their daily schedule. Must be easy for elderly users and secure.',
    sampleFollowUp:
      'Client update: Please add video teleconsultation inside the app and family member profiles under one login. Lab reports must support PDF uploads from our clinic portal, and we need Hindi + English language switching.',
  },
  {
    id: 'saas-dashboard',
    label: 'SaaS Dashboard',
    projectName: 'Fleet Logistics Telemetry Portal',
    projectType: 'SaaS Dashboard',
    clientRequest:
      'Build a clean B2B dashboard for dispatchers to monitor 50 delivery vans, track delayed routes, and export weekly driver performance CSVs. Needs role-based login for managers and dispatchers.',
    sampleFollowUp:
      'Update: Dispatchers also need instant WhatsApp/SMS alert triggers when a vehicle stops for more than 25 minutes, plus a customer tracking link without login.',
  },
];
