# Homework 67 — MongoDB Cursors, Aggregation & Performance Optimization

## Project Overview

This project extends Homework 66 by introducing advanced MongoDB data processing techniques, cursor-based document iteration, aggregation pipelines, streaming exports, and performance benchmarking.

The main objective is to demonstrate efficient processing of large datasets without loading all documents into application memory.

## Features

- Express.js MVC architecture
- MongoDB Atlas integration
- Mongoose and native MongoDB Driver
- Passport.js authentication
- Role-based authorization
- MongoDB CRUD operations
- Search, filtering, sorting and pagination
- Field projection
- Cursor-based document processing
- NDJSON streaming
- CSV and JSON streaming exports
- MongoDB Aggregation Pipeline
- Interactive Analytics Dashboard
- Performance Benchmark Dashboard
- Benchmark history and result exports
- Light and dark themes
- Automated testing and code coverage

## Technology Stack

| Technology          | Purpose                    |
| ------------------- | -------------------------- |
| Node.js             | JavaScript runtime         |
| Express.js          | Web application framework  |
| MongoDB Atlas       | Cloud database             |
| Mongoose            | MongoDB object modeling    |
| MongoDB Driver      | Native database operations |
| Passport.js         | Authentication             |
| EJS / Pug           | Server-side templates      |
| JavaScript          | Client-side functionality  |
| CSS                 | Responsive interface       |
| Node.js Test Runner | Automated testing          |
| Supertest           | HTTP integration testing   |

## Installation

Clone the repository:

```bash
git clone https://github.com/mmf2003/Homework67.git
cd Homework67
```

Install dependencies:

```bash
npm install
```

Create a `.env` file using `.env.example` as a reference.

Configure the MongoDB Atlas connection:

```env
PORT=3000
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@CLUSTER/homework67
SESSION_SECRET=your_session_secret
```

Configure any additional environment variables required by the authentication and administrator setup.

Seed the articles collection:

```bash
npm run seed:articles
```

Start the application:

```bash
npm start
```

Application URL:

```text
http://localhost:3000
```

## Database Structure

Database: `homework67`

| Collection         | Purpose                               |
| ------------------ | ------------------------------------- |
| articles           | Main application articles             |
| benchmark_articles | Dedicated performance testing dataset |

The benchmark collection is separated from application data to prevent performance experiments from modifying production articles.

## Application Pages

| Method | Route                  | Description           |
| ------ | ---------------------- | --------------------- |
| GET    | /users                 | Users page            |
| GET    | /articles              | Articles page         |
| GET    | /database/articles     | MongoDB articles      |
| GET    | /database/articles/:id | Article details       |
| GET    | /database/admin        | CRUD administration   |
| GET    | /database/analytics    | Analytics Dashboard   |
| GET    | /database/benchmark    | Performance Dashboard |
| GET    | /auth/login            | Login                 |
| GET    | /auth/register         | Registration          |
| GET    | /auth/profile          | User profile          |

Administrative functionality requires administrator authorization.

## MongoDB CRUD API

The CRUD functionality implemented in Homework 66 remains available.

| Method | Endpoint                    | Operation         |
| ------ | --------------------------- | ----------------- |
| GET    | /database/api/articles      | Find documents    |
| GET    | /database/api/articles/:id  | Find one document |
| POST   | /database/api/articles      | Insert one        |
| POST   | /database/api/articles/bulk | Insert many       |
| PATCH  | /database/api/articles/:id  | Update one        |
| PATCH  | /database/api/articles/bulk | Update many       |
| PUT    | /database/api/articles/:id  | Replace one       |
| DELETE | /database/api/articles/:id  | Delete one        |
| DELETE | /database/api/articles/bulk | Delete many       |

Example:

```http
GET /database/api/articles?category=Backend&fields=id,title,author
```

Write operations require administrator authorization and JSON requests.

## Cursor-Based Document Processing

Traditional array-based processing loads all matching documents into application memory.

```js
const documents = await collection.find({}).toArray();

for (const document of documents) {
    processDocument(document);
}
```

Cursor-based processing retrieves documents incrementally.

```js
const cursor = collection.find({}).batchSize(1000);

try {
    for await (const document of cursor) {
        processDocument(document);
    }
} finally {
    await cursor.close();
}
```

### Advantages

- Reduced application heap memory consumption.
- Incremental document processing.
- Configurable batch size.
- Improved scalability for large datasets.
- Explicit cursor cleanup.
- Support for streaming HTTP responses.

Cursor processing does not guarantee faster execution than array-based processing. Its primary advantage is reduced memory consumption.

## Cursor API

### NDJSON Streaming

```http
GET /database/api/cursor/articles
```

Example request:

```bash
curl "http://localhost:3000/database/api/cursor/articles"
```

Illustrative response:

```json
{"id":1,"title":"Getting Started with Node.js"}
{"id":2,"title":"Understanding Express.js"}
{"id":3,"title":"Template Engines in Express"}
```

NDJSON provides independent JSON documents separated by newline characters.

Documents can be processed individually without waiting for the entire response.

### CSV Export

```http
GET /database/api/cursor/export/csv
```

Download example:

```bash
curl -o articles.csv "http://localhost:3000/database/api/cursor/export/csv"
```

The server streams article records into a CSV response.

### JSON Export

```http
GET /database/api/cursor/export/json
```

Download example:

```bash
curl -o articles.json "http://localhost:3000/database/api/cursor/export/json"
```

The server generates a JSON export incrementally instead of building the complete dataset in memory.

The export interface supports a maximum of 100,000 documents per export.

## MongoDB Aggregation Pipeline

Aggregation operations execute statistical calculations directly inside MongoDB.

The application uses aggregation to calculate:

- Total number of articles.
- Number of unique authors.
- Number of unique categories.
- Total content length.
- Average content length.
- Minimum and maximum content length.
- Article distribution by category.
- Article distribution by author.
- Average articles per author.

### Aggregation Operators

| Operator    | Purpose                         |
| ----------- | ------------------------------- |
| `$match`    | Filter documents                |
| `$group`    | Group documents                 |
| `$sum`      | Calculate totals                |
| `$avg`      | Calculate averages              |
| `$min`      | Find minimum values             |
| `$max`      | Find maximum values             |
| `$sort`     | Sort aggregation results        |
| `$project`  | Transform result fields         |
| `$addToSet` | Collect unique values           |
| `$strLenCP` | Calculate Unicode string length |

### Example Aggregation

```js
const pipeline = [
    {
        $project: {
            contentLength: {
                $strLenCP: {
                    $ifNull: ["$content", ""],
                },
            },
        },
    },
    {
        $group: {
            _id: null,
            totalArticles: { $sum: 1 },
            totalContentLength: {
                $sum: "$contentLength",
            },
            averageContentLength: {
                $avg: "$contentLength",
            },
        },
    },
];

const result = await Article.aggregate(pipeline);
```

This approach transfers calculated statistics instead of transferring every document to the application.

## Analytics API

| Method | Endpoint                           | Description         |
| ------ | ---------------------------------- | ------------------- |
| GET    | /database/api/analytics/summary    | General statistics  |
| GET    | /database/api/analytics/categories | Category statistics |
| GET    | /database/api/analytics/authors    | Author statistics   |
| GET    | /database/api/analytics/content    | Content statistics  |

### Summary Statistics

```bash
curl "http://localhost:3000/database/api/analytics/summary"
```

Example statistics from the initial seeded dataset:

```json
{
    "totalArticles": 3,
    "uniqueAuthors": 3,
    "categories": 3,
    "totalContentLength": 308,
    "averageContentLength": 102.67,
    "articlesPerAuthor": 1
}
```

This example illustrates the calculated statistics rather than the complete HTTP response structure.

### Category Statistics

```bash
curl "http://localhost:3000/database/api/analytics/categories"
```

Returns grouped article statistics for each category.

### Author Statistics

```bash
curl "http://localhost:3000/database/api/analytics/authors"
```

Returns article counts and content statistics grouped by author.

### Content Statistics

```bash
curl "http://localhost:3000/database/api/analytics/content"
```

Returns minimum, maximum, average and total content length statistics.

## Analytics Dashboard

URL:

```text
http://localhost:3000/database/analytics
```

The dashboard provides:

- Key performance indicators.
- Category distribution charts.
- Author distribution charts.
- Content statistics.
- Category details.
- Author details.
- Filtering.
- CSV and JSON exports.
- Light and dark theme support.

All analytical calculations are performed using MongoDB aggregation operations.

## Performance Benchmark

The performance benchmark compares three data processing approaches.

### Array Processing

Loads matching documents into application memory using `toArray()`.

### Cursor Processing

Processes documents incrementally using an asynchronous iterator and configurable batch size.

### Aggregation Processing

Calculates statistics directly inside MongoDB using an aggregation pipeline.

### Benchmark Metrics

- Execution time.
- Documents processed.
- Documents per second.
- Heap memory before and after execution.
- Heap memory difference.
- Sampled peak heap memory.
- Sampled peak heap memory increase.
- Resident Set Size (RSS).
- Total content length.
- Average content length.
- Result consistency.

## Running the Benchmark

Generate benchmark documents:

```bash
npm run seed:benchmark
```

Start the server with garbage collection support:

```bash
npm run start:benchmark
```

Log in as an administrator and open:

```text
http://localhost:3000/database/benchmark
```

Alternatively, use the Benchmark API from an authenticated administrator session.

```http
GET /database/api/benchmark?limit=10000&batchSize=1000
```

### Benchmark Parameters

| Parameter | Default | Minimum | Maximum |
| --------- | ------: | ------: | ------: |
| limit     |    1000 |       1 |  100000 |
| batchSize |    1000 |       1 |    1000 |

The benchmark executes the three methods sequentially and compares their calculated results.

### Expected Response

The following is an abbreviated response example:

```json
{
    "success": true,
    "source": "MongoDB Atlas",
    "type": "performance-benchmark",
    "data": {
        "collection": "benchmark_articles",
        "requestedDocuments": 10000,
        "availableDocuments": 10000,
        "batchSize": 1000,
        "garbageCollectionEnabled": true,
        "resultsMatch": true,
        "results": [
            {
                "method": "array",
                "documentsProcessed": 10000,
                "totalContentLength": 12246000,
                "averageContentLength": 1224.6
            },
            {
                "method": "cursor",
                "documentsProcessed": 10000,
                "totalContentLength": 12246000,
                "averageContentLength": 1224.6
            },
            {
                "method": "aggregation",
                "documentsProcessed": 10000,
                "totalContentLength": 12246000,
                "averageContentLength": 1224.6
            }
        ]
    }
}
```

## Experimental Benchmark Results

Four experimental benchmark runs were performed using 10,000 documents stored in MongoDB Atlas.

### Execution Time

| Run | Batch Size |    Array |   Cursor | Aggregation |
| --- | ---------: | -------: | -------: | ----------: |
| 1   |        100 | 33.296 s | 87.000 s |     0.555 s |
| 2   |        100 | 38.269 s | 88.035 s |     0.396 s |
| 3   |        500 | 44.426 s | 67.971 s |     0.458 s |
| 4   |       1000 | 29.586 s | 38.606 s |     0.542 s |

### Sampled Peak Heap Memory Increase

| Run | Batch Size |     Array |    Cursor | Aggregation |
| --- | ---------: | --------: | --------: | ----------: |
| 1   |        100 | 34.898 MB | 12.598 MB |    0.188 MB |
| 2   |        100 | 26.466 MB | 15.902 MB |    0.148 MB |
| 3   |        500 | 34.406 MB | 13.638 MB |    0.149 MB |
| 4   |       1000 | 37.152 MB | 13.967 MB |    0.253 MB |

### Final Experimental Run

| Metric                 |     Array |    Cursor | Aggregation |
| ---------------------- | --------: | --------: | ----------: |
| Execution time         |  29.586 s |  38.606 s |     0.542 s |
| Documents per second   |   337.994 |   259.029 |   18447.421 |
| Peak heap increase     | 37.152 MB | 13.967 MB |    0.253 MB |
| Documents processed    |     10000 |     10000 |       10000 |
| Total content length   |  12246000 |  12246000 |    12246000 |
| Average content length |    1224.6 |    1224.6 |      1224.6 |

All three methods returned matching statistical results.

### Performance Analysis

The experimental results demonstrate:

- Cursor processing reduced sampled peak heap memory growth by approximately **62.4%** compared with array processing in the final run.
- Aggregation reduced sampled peak heap memory growth by approximately **99.3%**.
- Aggregation completed approximately **54.6 times faster** than array processing in the final run.
- Increasing cursor batch size from 100 to 1000 was associated with approximately **55.9% lower execution time**, compared with the average of the two batch-size-100 runs.

These results demonstrate the benefits of selecting an appropriate data processing method.

Array processing is suitable for small datasets. Cursor processing is preferable when documents must be processed individually with controlled memory consumption. Aggregation is preferable when the application requires calculated statistics rather than complete documents.

### Benchmark Limitations

The recorded measurements are historical experimental results obtained before the final benchmark service refactoring.

Execution time depends on network latency, MongoDB Atlas resources, database caching, dataset size and garbage collection.

Memory measurements represent sampled application-process memory, not MongoDB server memory or exact allocation peaks.

Methods execute sequentially within the same process, so previous operations may influence subsequent measurements.

The results should not be interpreted as universal performance guarantees.

## Performance Dashboard

The Performance Dashboard provides a graphical interface for benchmark execution and analysis.

Features include:

- Configurable document count.
- Configurable cursor batch size.
- Execution time comparison.
- Memory consumption comparison.
- Processing throughput comparison.
- Memory savings calculations.
- Result consistency validation.
- Detailed benchmark results.
- Benchmark history.
- CSV and JSON result exports.
- Light and dark themes.

## Automated Testing

Run all automated tests:

```bash
npm test
```

Run benchmark tests separately:

```bash
node --test tests/articleBenchmark.test.js
```

Run theme tests separately:

```bash
node --test tests/databaseTheme.test.js
```

Generate code coverage:

```bash
npm run test:coverage
```

### Verified Test Results

| Metric         |                   Result |
| -------------- | -----------------------: |
| Total tests    |                      900 |
| Passed         |                      900 |
| Failed         |                        0 |
| Test suites    |                      102 |
| Skipped        |                        0 |
| Cancelled      |                        0 |
| Pass rate      |                     100% |
| Execution time | Approximately 18 seconds |

### Test Coverage Areas

- Authentication and authorization.
- Session management.
- MongoDB CRUD operations.
- Request validation.
- Field projection.
- Search and pagination.
- Cursor processing.
- Aggregation pipelines.
- Export functionality.
- Benchmark calculations.
- Cursor cleanup.
- Unicode content processing.
- Theme switching.
- Redirect security.

### Selected Code Coverage Results

| File                       |  Lines | Branches | Functions |
| -------------------------- | -----: | -------: | --------: |
| app.js                     |   100% |     100% |      100% |
| database.js                |   100% |     100% |      100% |
| articleAnalyticsService.js |   100% |     100% |      100% |
| articleCursorService.js    |   100% |     100% |      100% |
| articleCrudService.js      |   100% |     100% |      100% |
| articleBenchmarkService.js | 85.18% |   94.34% |       95% |
| databaseAuth.js            |   100% |     100% |      100% |
| themeMiddleware.js         |   100% |     100% |      100% |

These values represent selected files from the coverage report, not overall project coverage.

## Security

- Password hashing.
- Session-based authentication.
- Role-based authorization.
- Administrator-only database modifications.
- Administrator-only performance benchmarking.
- Request parameter validation.
- Safe theme redirects.
- Environment-based database configuration.
- Protection against simultaneous benchmark execution within one application process.
- Separation of benchmark and application datasets.

Sensitive credentials must never be committed to the repository.

## NPM Commands

| Command                 | Description                    |
| ----------------------- | ------------------------------ |
| npm install             | Install dependencies           |
| npm start               | Start application              |
| npm run dev             | Development mode               |
| npm run seed:articles   | Seed articles                  |
| npm run seed:benchmark  | Generate benchmark dataset     |
| npm run start:benchmark | Start benchmark-enabled server |
| npm test                | Run automated tests            |
| npm run test:coverage   | Generate coverage report       |

## Homework Objectives

- [x] Integrate MongoDB Atlas.
- [x] Implement cursor-based document iteration.
- [x] Process documents without accumulating the complete result set.
- [x] Implement aggregation queries.
- [x] Calculate complex statistical metrics.
- [x] Demonstrate large dataset processing.
- [x] Implement streaming exports.
- [x] Compare array, cursor and aggregation performance.
- [x] Create Analytics Dashboard.
- [x] Create Performance Dashboard.
- [x] Implement automated tests.
- [x] Document API endpoints and testing instructions.

## Conclusion

This project demonstrates practical approaches to efficient MongoDB data processing.

Cursor-based processing reduces application memory requirements when working with large datasets, while aggregation pipelines allow complex statistical calculations to be performed directly inside the database.

The application combines these approaches with streaming exports, interactive dashboards, authentication, authorization and automated testing.

## Author

GitHub: https://github.com/mmf2003/Homework67.git
