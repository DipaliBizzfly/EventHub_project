import React from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/ui/Icon';

const pages = {
  terms: {
    title: 'Terms of Service',
    intro: 'EventHub helps organizers publish events and manage registrations, and helps participants discover events and register.',
    sections: [
      ['Accounts', 'Keep your account credentials private and provide accurate account information. You are responsible for activity carried out through your account.'],
      ['Events and registrations', 'Organizers are responsible for the event details they publish, including schedule, venue, capacity, fees, and registration conditions. Participants should review those details before registering.'],
      ['Acceptable use', 'Do not use EventHub unlawfully, interfere with its operation, or attempt to access accounts or information without authorization.'],
      ['Operator details and applicable terms', 'The service operator’s legal name, contact information, governing law, dispute process, liability terms, cancellation/refund rules, and effective date were not supplied. These details require business and legal review before this page is used as a binding agreement.']
    ]
  },
  privacy: {
    title: 'Privacy Policy',
    intro: 'This page summarizes account and event information the EventHub application uses to provide its current features. The operator should verify this draft against the deployed service and applicable requirements.',
    sections: [
      ['Information used', 'The application handles account details such as email address, name, and optional mobile number, along with profile preferences, event information, registrations, attendance records, and notifications.'],
      ['How information is used', 'Information is used to authenticate accounts, manage profiles and events, provide event discovery and registration, support attendance tracking, and deliver in-app notifications. Registration information is available to the relevant organizer for event administration.'],
      ['Retention and requests', 'The application code does not define a complete retention schedule or privacy request process. The service operator should document retention, deletion, security practices, and how users can submit privacy requests.'],
      ['Operator and contact details', 'The operator’s legal identity, privacy contact, hosting regions, applicable jurisdictions, and effective date were not supplied. Add and review these details before publication.']
    ]
  }
};

export function LegalPage({ document }) {
  const page = pages[document] || pages.terms;
  return <main className="public-legal-page">
    <header className="public-legal-header page-container"><Link to="/" className="landing-brand"><span className="brand-mark"><Icon name="calendar" size={30} /></span><span>EventHub</span></Link><Link to="/" className="public-legal-back">Back to EventHub</Link></header>
    <article className="public-legal-document"><p className="public-legal-eyebrow">EventHub · Information</p><h1>{page.title}</h1><p className="public-legal-intro">{page.intro}</p><div className="public-legal-review"><strong>Draft for review.</strong> The operator-specific information listed below must be confirmed before launch.</div>{page.sections.map(([heading, text]) => <section key={heading}><h2>{heading}</h2><p>{text}</p></section>)}<p className="public-legal-updated">Review the final version with the EventHub service operator before publication.</p></article>
    <footer className="public-legal-footer"><Link to="/terms">Terms of Service</Link><Link to="/privacy">Privacy Policy</Link></footer>
  </main>;
}
