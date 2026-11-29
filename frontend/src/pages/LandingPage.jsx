import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/ui/Icon';
import MaroonCalendarIllustration from '../eventhub-maroon-calendar.png';

function LandingIcon({ name, size = 22 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  const drawings = {
    sparkle: <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
    bars: <><path d="M4 20V13h4v7M10 20V8h4v12M16 20V4h4v16"/></>,
    link: <><path d="M10 13a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.1 0l-3 3A5 5 0 0 0 11 21.1l1.7-1.7"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></>,
    calendarPlus: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M12 13v5M9.5 15.5h5"/></>,
    linkedin: <><path d="M5 9v10M5 5h.01M10 19v-6a4 4 0 0 1 8 0v6M10 9v10"/></>,
    github: <><path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 6v-3.9a3.4 3.4 0 0 0-.9-2.7c3-.3 6.2-1.5 6.2-6.8a5.3 5.3 0 0 0-1.4-3.7 4.9 4.9 0 0 0-.1-3.7s-1.2-.4-3.9 1.4a13.5 13.5 0 0 0-7.1 0C5.1.8 3.9 1.2 3.9 1.2a4.9 4.9 0 0 0-.1 3.7 5.3 5.3 0 0 0-1.4 3.7c0 5.3 3.2 6.5 6.2 6.8a3.4 3.4 0 0 0-.9 2.7V22"/></>,
    video: <><rect x="3" y="6" width="18" height="12" rx="3"/><path d="m10 9 5 3-5 3z"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>
  };
  return <svg {...common}>{drawings[name] || <circle cx="12" cy="12" r="9" />}</svg>;
}

function EventThumbnail({ scene }) {
  return <div className={`event-thumb event-thumb-${scene}`} aria-hidden="true"><span /><i /><b /></div>;
}

function DashboardPreview() {
  return (
    <div className="hero-art landing-calendar-art" aria-label="3D EventHub calendar with participant, ticket and megaphone icons">
      <img src={MaroonCalendarIllustration} alt="A maroon EventHub calendar surrounded by participant, ticket and megaphone icons" />
    </div>
  );
}

const features = [
  { icon: 'calendar', title: 'Easy Event Setup', text: 'Create and publish events in minutes.' },
  { icon: 'users', title: 'Smooth Registrations', text: 'Manage participants and track attendance.' },
  { icon: 'bars', title: 'Real-Time Updates', text: 'Get instant event and registration insights.' },
  { icon: 'bell', title: 'Smart Notifications', text: 'Send reminders and important updates.' }
];

const steps = [
  { icon: 'calendarPlus', title: 'Create an Event', text: 'Set up your event details in a few clicks.' },
  { icon: 'link', title: 'Share & Invite', text: 'Let people discover and register for your event.' },
  { icon: 'users', title: 'Manage & Track', text: 'Handle registrations and view real-time insights.' }
];

export function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const targets = document.querySelectorAll('[data-reveal]');
    if (!('IntersectionObserver' in window)) {
      targets.forEach(target => target.classList.add('is-visible'));
      return undefined;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    targets.forEach(target => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="landing-page">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <Link to="/" className="landing-brand" aria-label="EventHub home" onClick={closeMenu}><span className="brand-mark"><Icon name="calendar" size={30} /></span><span>EventHub</span></Link>
          <button className="mobile-menu-button" type="button" aria-expanded={menuOpen} aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} onClick={() => setMenuOpen(open => !open)}><Icon name={menuOpen ? 'chevron-up' : 'menu'} size={22} /></button>
          <nav className={`landing-links ${menuOpen ? 'is-open' : ''}`} aria-label="Main navigation">
            <a className="nav-home" href="#home" onClick={closeMenu}>Home</a>
            <a href="#features" onClick={closeMenu}>Features</a>
            <a href="#how-it-works" onClick={closeMenu}>How It Works</a>
            <Link to="/participant/browse" onClick={closeMenu}>Events</Link>
          </nav>
          <div className="landing-nav-actions"><Link className="button button-outline nav-signin" to="/login">Sign In</Link><Link className="button button-primary nav-cta" to="/login?mode=register">Get Started <LandingIcon name="arrow" size={18} /></Link></div>
        </div>
      </header>

      <main>
        <section id="home" className="landing-hero page-container">
          <div className="hero-copy">
            <div className="hero-kicker"><LandingIcon name="sparkle" size={16} /><span>Event Management Made Simple</span></div>
            <h1>Create, Manage and<br className="desktop-break" /> Join <span>Events Effortlessly</span></h1>
            <p id="about" className="hero-description">EventHub is a simple and powerful platform to organize events, manage registrations, and bring people together — all in one place.</p>
            <div className="hero-actions"><Link className="button button-primary hero-primary" to="/login?mode=register">Get Started Free <LandingIcon name="arrow" size={19} /></Link><Link className="button button-outline hero-secondary" to="/participant/browse">Browse Events</Link></div>
            <div className="trust-points">
              <div className="trust-point"><span><Icon name="users" size={21} /></span><div><b>For Organizers</b><small>Create &amp; manage events</small></div></div>
              <div className="trust-point"><span><LandingIcon name="user" size={21} /></span><div><b>For Participants</b><small>Discover &amp; register</small></div></div>
              <div className="trust-point"><span><LandingIcon name="shield" size={21} /></span><div><b>Secure &amp; Reliable</b><small>Your data is protected</small></div></div>
            </div>
          </div>
          <DashboardPreview />
        </section>

        <section id="features" className="features-section page-container" data-reveal>
          <div className="section-heading"><div className="eyebrow"><span />Features<span /></div><h2>Everything You Need for Events</h2><p>A complete solution for both event organizers and participants.</p></div>
          <div className="feature-grid">{features.map((feature, index) => <article className={`feature-card feature-card-${index + 1}`} key={feature.title} data-reveal><div className="feature-icon">{feature.icon === 'bars' ? <LandingIcon name="bars" size={32} /> : <Icon name={feature.icon} size={32} />}</div><h3>{feature.title}</h3><p>{feature.text}</p></article>)}</div>
        </section>

        <section id="how-it-works" className="steps-section page-container" data-reveal>
          <div className="section-heading"><div className="eyebrow"><span />How It Works<span /></div><h2>Get Started in 3 Simple Steps</h2></div>
          <div className="steps-grid">{steps.map((step, index) => <React.Fragment key={step.title}><article className="step-card" data-reveal><div className="step-icon-wrap"><div className="step-icon">{step.icon === 'users' ? <Icon name="users" size={34} /> : <LandingIcon name={step.icon} size={34} />}</div><span className="step-number">{index + 1}</span></div><div className="step-copy"><h3>{step.title}</h3><p>{step.text}</p></div></article>{index < steps.length - 1 && <div className={`step-connector connector-${index + 1}`} aria-hidden="true" />}</React.Fragment>)}</div>
        </section>

        <section className="landing-cta page-container" data-reveal>
          <div className="cta-icon"><LandingIcon name="calendarPlus" size={42} /></div><div className="cta-copy"><h2>Ready to host your next event?</h2><p>Join EventHub today and make your events more organized, engaging, and successful.</p></div><Link className="button cta-button" to="/login?mode=register">Get Started Free <LandingIcon name="arrow" size={18} /></Link><div className="cta-decoration" aria-hidden="true" />
        </section>
      </main>

      <footer className="landing-footer page-container">
        <Link to="/" className="footer-brand"><span className="brand-mark"><Icon name="calendar" size={25} /></span><b>EventHub</b></Link>
        <nav className="footer-links" aria-label="Footer navigation"><a href="#features">Features</a><Link to="/participant/browse">Events</Link><a href="#about">About</a><Link to="/terms">Terms of Service</Link><Link to="/privacy">Privacy Policy</Link></nav>
        <div className="social-icons" aria-label="Social media"><span aria-label="LinkedIn"><LandingIcon name="linkedin" size={18} /></span><span aria-label="GitHub"><LandingIcon name="github" size={18} /></span><span aria-label="YouTube"><LandingIcon name="video" size={19} /></span></div>
      </footer>
    </div>
  );
}
