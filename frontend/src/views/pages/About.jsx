import Avatar from "../../components/Avatar";

// NOTE: placeholder content — replace with your real team / services.
const team = [
    { name: "Louis Ferguson", role: "Editor in Chief" },
    { name: "Frances Guerrero", role: "Managing Editor" },
    { name: "Larry Lawson", role: "Director Graphics" },
    { name: "Louis Crawford", role: "Editor, Coverage" },
];

const services = [
    { icon: "bi-globe2", title: "Global news services", text: "Perceived end knowledge certainly day sweetness why cordially. Ask a quick six seven offer see among." },
    { icon: "bi-briefcase-fill", title: "Commercial services", text: "Speedily say has suitable disposal add boy. On forth doubt miles of child. Exercise joy man children rejoiced." },
    { icon: "bi-people-fill", title: "Public services", text: "Yet uncommonly his ten who diminution astonished. Demesne new manners savings staying had." },
];

function About() {
    return (
        <div className="container py-4">
            <div className="mx-auto" style={{ maxWidth: 860 }}>
                <h1 className="page-title">Our story</h1>
                <p className="lead">
                    The Luminary Story: Lighting the Way for Your Words. Every voice deserves a clear, bright space to be heard.
                </p>
                <p>
                    The moment inspiration strikes—that fleeting idea, that passionate argument, that profound observation—you shouldn't have to wrestle with your tools. You should be able to write, share, and connect without friction.
                </p>
                <p>
                    We created Luminary because we believe the journey from a thought to a published post should be as seamless as turning on a light.
                </p>
                <p>
                    Our mission was simple: to build a platform that is robust, reliable, and utterly beautiful. A platform where you feel empowered the second you log in, knowing your words are protected and your message will be delivered with clarity.
                </p>
                <p>
                    Luminary is designed to travel with you. Whether your readers are catching up on the latest posts during their morning commute or exploring your archives on a quiet evening at home, the experience is always smooth, always responsive, and always a delight.
                </p>
                <p>
                    Luminary is your stage. It’s where your ideas find their shine, and your influence takes flight. Join us, and discover the power of a platform built for your brilliance.
                </p>

                <h2 className="h3 mt-5 mb-3">We do this across:</h2>
                <ul>
                    <li>A pleasure exertion if believed provided to. All led out world this music while asked. Paid mind even sons does he door no.</li>
                    <li>Warrant private blushes removed an in equally totally if. Delivered dejection necessary objection do Mr prevailed.</li>
                    <li>Mr feeling does chiefly cordial in do. Imprudence attachment him his for sympathize. Large above be to means.</li>
                    <li>Dashwood does provide stronger is. But discretion frequently sir she instruments unaffected admiration everything.</li>
                </ul>

                <h2 className="h3 mt-5 mb-3">Our team</h2>
                <div className="row g-4">
                    {team.map((member) => (
                        <div className="col-6 col-lg-3" key={member.name}>
                            <div className="text-center">
                                <Avatar name={member.name} size={96} className="mb-2" />
                                <h3 className="h6 mb-0">{member.name}</h3>
                                <p className="small text-muted mb-0">{member.role}</p>
                            </div>
                        </div>
                    ))}
                </div>

                <h2 className="h3 mt-5 mb-3">What we do</h2>
                <div className="row g-4">
                    {services.map((service) => (
                        <div className="col-md-6 col-lg-4" key={service.title}>
                            <div className="feature-tile">
                                <span className="feature-icon mb-3">
                                    <i className={`bi ${service.icon}`} aria-hidden="true" />
                                </span>
                                <h3 className="h5">{service.title}</h3>
                                <p className="mb-0 text-muted">{service.text}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default About;
