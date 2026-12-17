import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="border-t border-[#E5E2D8] bg-white">
      <div className="mx-auto max-w-[1280px] px-6 py-12 lg:px-10">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-sm">
            <Link
              to="/"
              className="font-display text-lg font-bold tracking-tight text-[#162019]"
            >
              FoodBridge
            </Link>
            <p className="mt-2 text-sm leading-relaxed text-[#4B584E]">
              Connecting restaurants, caterers, and households with verified NGOs and
              volunteers so edible surplus food reaches neighborhood tables.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3">
            <div>
              <h3 className="font-display font-semibold text-[#162019]">Platform</h3>
              <ul className="mt-3 space-y-2 text-[#4B584E]">
                <li>
                  <Link to="/browse" className="hover:text-[#162019] transition-colors">
                    Browse Donations
                  </Link>
                </li>
                <li>
                  <a href="/#how-it-works" className="hover:text-[#162019] transition-colors">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="/#features" className="hover:text-[#162019] transition-colors">
                    Features
                  </a>
                </li>
                <li>
                  <a href="/#impact" className="hover:text-[#162019] transition-colors">
                    Impact
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display font-semibold text-[#162019]">Participate</h3>
              <ul className="mt-3 space-y-2 text-[#4B584E]">
                <li>
                  <Link to="/auth?mode=register&role=donor" className="hover:text-[#162019] transition-colors">
                    Donate Food
                  </Link>
                </li>
                <li>
                  <Link to="/auth?mode=register&role=ngo" className="hover:text-[#162019] transition-colors">
                    Join as an NGO
                  </Link>
                </li>
                <li>
                  <Link to="/auth?mode=register&role=volunteer" className="hover:text-[#162019] transition-colors">
                    Volunteer for Pickups
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display font-semibold text-[#162019]">Contact</h3>
              <ul className="mt-3 space-y-2 text-[#4B584E]">
                <li>coord@foodbridge.org</li>
                <li>Mon–Sun, 6:00 AM – 10:00 PM</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#E5E2D8] pt-6 text-xs text-[#647167] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} FoodBridge. Save Food. Share Hope.</p>
          <p>Sample records seeded for demonstration are labeled clearly alongside live entries.</p>
        </div>
      </div>
    </footer>
  );
}
