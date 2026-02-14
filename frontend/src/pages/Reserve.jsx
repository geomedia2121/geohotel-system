import React, { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import "./Reserve.css";

const ROOMS = [
  {
    type: "Standard",
    img: "/images/standard.jpg",
    desc: "Comfortable & affordable for everyday stays.",
    rating: 4.6,
    perks: ["Free Wi-Fi", "Smart TV", "Air-Conditioning", "Daily Cleaning"],
    tag: "Best Value",
  },
  {
    type: "Deluxe",
    img: "/images/deluxe.jpg",
    desc: "Spacious luxury with premium comfort.",
    rating: 4.8,
    perks: ["Bigger Bed", "City View", "Mini Bar", "Fast Wi-Fi"],
    tag: "Most Popular",
  },
  {
    type: "Suite",
    img: "/images/suite.jpg",
    desc: "Elite experience for special occasions.",
    rating: 4.9,
    perks: ["Living Area", "Luxury Bathroom", "VIP Service", "Best View"],
    tag: "Premium",
  },
];

export default function Reserve() {
  const [roomType, setRoomType] = useState("Standard");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [price, setPrice] = useState(null);
  const [priceStatus, setPriceStatus] = useState("idle"); // idle | loading | ready | error

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    guests: 1,
    stay_plan: "24hrs",
    checkin_at: "",
    checkout_at: "",
  });

  const selectedRoom = useMemo(
    () => ROOMS.find((r) => r.type === roomType) || ROOMS[0],
    [roomType]
  );

  function update(e) {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  }

  async function previewPrice(rt, sp) {
    if (!rt || !sp) return;

    try {
      setPriceStatus("loading");
      const res = await api.get(
        `/api/pricing/preview?room_type=${encodeURIComponent(rt)}&stay_plan=${encodeURIComponent(sp)}`
      );
      setPrice(res.data.price);
      setPriceStatus("ready");
    } catch {
      setPrice(null);
      setPriceStatus("error");
    }
  }

  // initial preview once page loads
  useEffect(() => {
    previewPrice(roomType, form.stay_plan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg("");

    try {
      await api.post("/api/bookings", {
        ...form,
        guests: Number(form.guests),
        room_type: roomType,
      });

      setMsg("✅ Reservation submitted! Check your email for confirmation.");
      setForm({
        name: "",
        email: "",
        phone: "",
        guests: 1,
        stay_plan: "24hrs",
        checkin_at: "",
        checkout_at: "",
      });
      // keep the room selection, but refresh price
      previewPrice(roomType, "24hrs");
    } catch (e2) {
      setMsg(e2?.response?.data?.error || "Booking failed");
    } finally {
      setBusy(false);
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="reservePage">
      {/* Sticky Booking Bar */}
      <div className="stickyBar">
        <div className="stickyLeft">
          <div className="stickyTitle">Geo Hotel</div>
          <div className="stickySub">
            {roomType} • {form.stay_plan}
            {priceStatus === "ready" && price !== null ? (
              <span className="chip">Est. ${price}</span>
            ) : (
              <span className="chip chipSoft">Price preview</span>
            )}
          </div>
        </div>

        <a className="stickyBtn" href="#booking">
          Book Now
        </a>
      </div>

      {/* HERO */}
      <section className="hero">
        <div className="heroOverlay">
          <div className="heroBadge">Instant Confirmation • Secure Booking</div>
          <h1>Book Your Perfect Stay</h1>
          <p>Luxury • Comfort • Clean Rooms • Affordable Rates</p>

          <div className="heroCtas">
            <a href="#rooms" className="ctaBtn">
              Explore Rooms
            </a>
            <a href="#booking" className="ctaBtn ghost">
              Reserve Now
            </a>
          </div>

          <div className="trustRow">
            <div className="trustCard">🔒 Secure Reservation</div>
            <div className="trustCard">⚡ Instant Email Confirmation</div>
            <div className="trustCard">💬 24/7 Support</div>
          </div>
        </div>
      </section>

      {/* ROOMS */}
      <section id="rooms" className="rooms">
        <div className="sectionHead">
          <h2>Choose Your Room</h2>
          <p>Tap a room to select it. You’ll see an estimated price instantly.</p>
        </div>

        <div className="roomGrid">
          {ROOMS.map((r) => (
            <button
              type="button"
              key={r.type}
              className={`roomCard ${roomType === r.type ? "active" : ""}`}
              onClick={() => {
                setRoomType(r.type);
                previewPrice(r.type, form.stay_plan);
              }}
            >
              <div className="roomImgWrap">
                <img src={r.img} alt={r.type} />
                <div className="roomTag">{r.tag}</div>
              </div>

              <div className="roomInfo">
                <div className="roomTop">
                  <h3>{r.type}</h3>
                  <div className="stars">
                    ⭐ {r.rating}
                  </div>
                </div>

                <p>{r.desc}</p>

                <div className="perkRow">
                  {r.perks.slice(0, 3).map((p) => (
                    <span key={p} className="perk">{p}</span>
                  ))}
                  <span className="perk perkMore">+ more</span>
                </div>

                <div className="roomBtnRow">
                  <span className="selectBtn">
                    {roomType === r.type ? "Selected ✅" : "Select Room"}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* HIGHLIGHTS */}
      <section className="highlights">
        <div className="hiGrid">
          <div className="hiCard">
            <div className="hiIcon">🧼</div>
            <div className="hiTitle">Clean & Fresh</div>
            <div className="hiSub">Daily cleaning and neat bedding.</div>
          </div>
          <div className="hiCard">
            <div className="hiIcon">📍</div>
            <div className="hiTitle">Great Location</div>
            <div className="hiSub">Easy access to key areas.</div>
          </div>
          <div className="hiCard">
            <div className="hiIcon">💳</div>
            <div className="hiTitle">Flexible Stay Plans</div>
            <div className="hiSub">Hours, days, and weekly stays.</div>
          </div>
          <div className="hiCard">
            <div className="hiIcon">🛎️</div>
            <div className="hiTitle">Fast Check-in</div>
            <div className="hiSub">Quick processing on arrival.</div>
          </div>
        </div>
      </section>

      {/* BOOKING */}
      <section id="booking" className="booking">
        <div className="bookingWrap">
          <div className="bookingLeft">
            <h2>Reserve Your Room</h2>
            <p className="bookingHint">
              You selected: <b>{roomType}</b>
            </p>

            {/* Price preview panel */}
            <div className="pricePanel">
              <div className="priceTitle">Estimated Price</div>

              {priceStatus === "loading" && <div className="priceValue">Calculating…</div>}

              {priceStatus === "ready" && price !== null && (
                <div className="priceValue">
                  ${price} <span className="priceMeta">({form.stay_plan})</span>
                </div>
              )}

              {(priceStatus === "idle" || priceStatus === "error" || price === null) && (
                <div className="priceValue soft">
                  Select room & plan to see price
                </div>
              )}

              <div className="priceNote">
                Final total may vary by availability and confirmation rules.
              </div>
            </div>

            {msg && (
              <div className={`msg ${msg.startsWith("✅") ? "msgOk" : "msgErr"}`}>
                {msg}
              </div>
            )}
          </div>

          <div className="bookingRight">
            <form onSubmit={submit} className="form">
              <div className="two">
                <input
                  name="name"
                  placeholder="Full Name"
                  required
                  value={form.name}
                  onChange={update}
                />
                <input
                  name="phone"
                  placeholder="Phone Number"
                  value={form.phone}
                  onChange={update}
                />
              </div>

              <input
                name="email"
                placeholder="Email Address"
                required
                value={form.email}
                onChange={update}
              />

              <div className="two">
                <input
                  type="number"
                  name="guests"
                  min="1"
                  max="10"
                  value={form.guests}
                  onChange={update}
                />

                <select
                  name="stay_plan"
                  value={form.stay_plan}
                  onChange={(e) => {
                    update(e);
                    previewPrice(roomType, e.target.value);
                  }}
                >
                  <option value="1hr">1 Hour</option>
                    <option value="2hr">2 Hours</option>
                    <option value="5hr">5 Hours</option>
                    <option value="10hr">10 Hours</option>
                    <option value="24hr">24 Hours</option>
                    <option value="2days">2 Days</option>
                    <option value="1week">1 Week</option>
                    </select>
              </div>

              <div className="two">
                <input
                  type="date"
                  name="checkin_at"
                  required
                  min={today}
                  value={form.checkin_at}
                  onChange={update}
                />
                <input
                  type="date"
                  name="checkout_at"
                  required
                  min={form.checkin_at || today}
                  value={form.checkout_at}
                  onChange={update}
                />
              </div>

              <button disabled={busy}>
                {busy ? "Booking..." : "Confirm Reservation"}
              </button>

              <div className="miniTrust">
                🔒 Secure form • 📩 Instant email • 🕐 Fast processing
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="faq">
        <div className="sectionHead">
          <h2>Quick Questions</h2>
          <p>Everything you need to know before you reserve.</p>
        </div>

        <div className="faqGrid">
          <div className="faqItem">
            <div className="q">Do I get confirmation?</div>
            <div className="a">Yes. After submitting, you’ll receive an email confirmation.</div>
          </div>
          <div className="faqItem">
            <div className="q">Can I book for hours?</div>
            <div className="a">Yes. Choose 1hr, 2hrs, 5hrs, 10hrs, or 24hrs.</div>
          </div>
          <div className="faqItem">
            <div className="q">How does pricing work?</div>
            <div className="a">Pricing depends on room type + stay plan. The estimate updates instantly.</div>
          </div>
          <div className="faqItem">
            <div className="q">Can I book multiple guests?</div>
            <div className="a">Yes, select guests from 1 to 10.</div>
          </div>
        </div>
      </section>

      <footer className="footer">
        © {new Date().getFullYear()} Geo Hotel • Luxury Redefined
      </footer>
    </div>
  );
}
