import { getLotteryPayload, isTestOperation } from './lotteryData.js';

export default async function handleTestLotteryApi(req, res) {
  const operation = Array.isArray(req.query.operation)
    ? req.query.operation[0]
    : req.query.operation;

  if (!isTestOperation(operation)) {
    return res.status(404).json({ error: 'Not Found' });
  }

  const expectedMethod = operation === 'gameName' ? 'GET' : 'POST';
  if (req.method !== expectedMethod) {
    res.setHeader('Allow', expectedMethod);
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const data = await getLotteryPayload(operation, req.body?.message);
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
    return res.status(200).json(data);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      error: statusCode === 500 ? 'Internal Server Error' : error.message,
      details: error.message,
    });
  }
}
