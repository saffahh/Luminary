// NOTE: placeholder contact details — replace with your real ones.
const offices = [
    { title: "Address information", address: "2492 Centennial NW, Acworth, GA, 30102", hours: "9:30 am to 6:00 pm" },
    { title: "Contact information", address: "750 Sing Sing Rd, Horseheads, NY, 14845", hours: "9:00 am to 5:30 pm", intro: "Get in touch with us to see how we can help you with your query" },
];

function Contact() {
    return (
        <div className="container py-4">
            <div className="mx-auto" style={{ maxWidth: 900 }}>
                <h1 className="page-title text-center mb-4">Contact us</h1>

                <iframe
                    className="map-frame"
                    title="Our location on the map"
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3022.9663095343008!2d-74.00425878428698!3d40.74076684379132!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x89c259bf5c1654f3%3A0xc80f9cfce5383d5d!2sGoogle!5e0!3m2!1sen!2sin!4v1586000412513!5m2!1sen!2sin"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                />

                <div className="row g-4 mt-2">
                    {offices.map((office) => (
                        <div className="col-sm-6" key={office.title}>
                            <div className="feature-tile">
                                <h2 className="h4">{office.title}</h2>
                                {office.intro && <p className="text-muted">{office.intro}</p>}
                                <address>{office.address}</address>
                                <p className="mb-2">
                                    Call: <a href="tel:+1234567890" className="text-reset"><u>+123 4567 890 (Toll-free)</u></a>
                                </p>
                                <p className="mb-2">
                                    Email: <a href="mailto:Luminary@gmail.com" className="text-reset"><u>Luminary@gmail.com</u></a>
                                </p>
                                <p className="mb-0">
                                    Support time: Monday to Saturday
                                    <br />
                                    {office.hours}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default Contact;
