import Head from "next/head";

export function PrimaryDataError({ config, legacyPath, fallbackLabel = "Mở bản Legacy" }) {
  return (
    <>
      <Head>
        <title>{config.title}</title>
      </Head>
      <main className="primary-error">
        <p>Không tải được dữ liệu Supabase.</p>
        <a href={legacyPath}>{fallbackLabel}</a>
        <style jsx>{`
          .primary-error {
            display: grid;
            min-height: 100vh;
            place-content: center;
            gap: 14px;
            background: #eef4f3;
            color: #102a2a;
            font-family: Inter, system-ui, sans-serif;
            text-align: center;
          }
          p {
            margin: 0;
            font-size: 20px;
            font-weight: 800;
          }
          a {
            border-radius: 10px;
            padding: 12px 18px;
            background: #155e5b;
            color: white;
            font-weight: 900;
            text-decoration: none;
          }
        `}</style>
      </main>
    </>
  );
}
