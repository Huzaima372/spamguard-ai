export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f1f2ff",
          100: "#e5e6ff",
          500: "#5750e8",
          600: "#4b43d6",
          700: "#3f37bd"
        }
      },
      boxShadow: {
        soft: "0 18px 50px rgba(24, 32, 56, .08)"
      }
    }
  },
  plugins: []
}
