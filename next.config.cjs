/** @type {import('next').NextConfig} */
const nextConfig = {
  compress: true,
  poweredByHeader: false,
  images: {
    domains: ["res.cloudinary.com"],
  },
  async redirects() {
    return [
      { source: "/legacy", destination: "/graph/legacy", permanent: false },
      {
        source: "/legacy/:path+",
        destination: "/graph/legacy/:path+",
        permanent: false,
      },
      {
        source: "/lotto/:path+",
        destination: "/graph/lotto/:path+",
        permanent: false,
      },
      { source: "/mega", destination: "/graph/mega", permanent: false },
      {
        source: "/mega/:path+",
        destination: "/graph/mega/:path+",
        permanent: false,
      },
      { source: "/power", destination: "/graph/power", permanent: false },
      {
        source: "/power/:path+",
        destination: "/graph/power/:path+",
        permanent: false,
      },
      {
        source: "/super/:path+",
        destination: "/graph/super/:path+",
        permanent: false,
      },
    ];
  },
};

module.exports = nextConfig;
